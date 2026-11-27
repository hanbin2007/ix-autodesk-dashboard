import { useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useIsoLayoutEffect, useLatest } from './hooks';

/*
 * Motion helpers shared by the components, ported from iX utils/animation.js and utils/animate.js.
 * CSS transitions and @keyframes in the CSS Modules do most of the work; these cover the rest:
 * keeping an overlay on the page while its exit animation plays, reading a duration from a time
 * token, and element.animate() for the few places where iX animates in script.
 */

/** iX Easing (utils/animate.js), for element.animate(). CSS uses --ixa-ease-out-quad and --ixa-ease-in-out-sine. */
export const Easing = {
  linear: 'linear',
  easeOutQuad: 'cubic-bezier(0.33, 0.67, 0.67, 1)',
  easeInOutSine: 'cubic-bezier(0.37, 0, 0.63, 1)',
} as const;

/** iX Animation.prefersReducedMotion(). */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A CSS time ('150ms', '0.3s', '0') in milliseconds, as iX Animation.parseTime; anything else is 0. */
export function parseTime(raw: string): number {
  const match = raw.trim().match(/^(-?\d*\.?\d+)(ms|s)?$/);
  if (!match) return 0;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return match[2] === 's' ? value * 1000 : value;
}

/**
 * Reads a duration in ms from a custom property on `element` (a --theme-*-time token, or a
 * component's private --ix-*-duration that points at one). It is 0 when the property doesn't
 * resolve (no stylesheet, as in jsdom), when it is 0, and when the user prefers reduced motion
 * (as iX Animation does), so callers can skip straight to the end state.
 */
export function readTime(element: Element | null | undefined, property: string): number {
  if (!element || typeof window === 'undefined' || prefersReducedMotion()) return 0;
  return parseTime(window.getComputedStyle(element).getPropertyValue(property));
}

export interface AnimateOptions {
  /** ms. */
  duration: number;
  /** ms before it starts; the first keyframe holds meanwhile. */
  delay?: number;
  easing?: string;
  iterations?: number;
}

/**
 * iX animate() (utils/animate.js) for the places iX animates in script: element.animate() with
 * iX's options, not persisted (iX `persist: false`): the element goes back to its own styles when
 * it ends. Returns null when nothing would move (no element, no Web Animations support as in
 * jsdom, reduced motion, or a zero duration and delay); the caller then applies the end state.
 */
export function animate(
  element: Element | null | undefined,
  keyframes: Keyframe[],
  { duration, delay = 0, easing = Easing.linear, iterations = 1 }: AnimateOptions,
): Animation | null {
  if (!element || typeof element.animate !== 'function' || prefersReducedMotion()) return null;
  if (duration <= 0 && delay <= 0) return null;
  return element.animate(keyframes, { duration, delay, easing, iterations, fill: 'backwards' });
}

/**
 * iX shakeInput (input/input.animation.js): the short side-to-side shake of a field that refused
 * a key (`allowedCharactersPattern`). Three runs of --theme-default-time with ease-in-out-sine.
 */
export function shakeInput(input: HTMLElement | null): void {
  const x = 5;
  animate(
    input,
    [0, -x, x, -x / 2, x / 2, 0].map((offset) => ({ transform: `translateX(${offset}px)` })),
    { duration: readTime(input, '--theme-default-time'), easing: Easing.easeInOutSine, iterations: 3 },
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Presence                                                                                    */
/* ------------------------------------------------------------------------------------------ */

export type PresenceState = 'entering' | 'open' | 'exiting';

export interface Presence {
  /** Render the element: true while open and while its exit animation plays. */
  mounted: boolean;
  /** `entering` for the enter duration after opening, `open`, then `exiting` until it unmounts. */
  state: PresenceState;
}

type Phase = PresenceState | 'closed';

/**
 * Keeps an overlay on the page while it animates out, then lets it go. Our overlays unmount when
 * they close, but iX plays an exit animation first (modal slide-out, toast fade-out, menu overlay
 * fade-out): render the element while `mounted`, and put its exit animation on `state === 'exiting'`.
 *
 * The duration comes from `time`: a custom property read from `ref`'s computed style (a
 * --theme-*-time token, default --theme-default-time) or a number of ms. A duration of 0 unmounts
 * at once, in the same commit as the close: that covers reduced motion (the tokens are 0) and
 * jsdom (no stylesheet, so the property doesn't resolve). Opening again during the exit cancels it.
 *
 * `onExited` runs once the element has left after an exit (also right away for a 0 duration).
 * Focus traps, scroll locks and close callbacks should keep following `open`, not `mounted`.
 */
export function usePresence(
  open: boolean,
  ref: RefObject<Element | null>,
  time: string | number = '--theme-default-time',
  onExited?: () => void,
): Presence {
  const [phase, setPhase] = useState<Phase>(open ? 'entering' : 'closed');
  // Follow `open` while rendering, so the element mounts, or starts its exit, in the same commit.
  let current = phase;
  if (open && (phase === 'closed' || phase === 'exiting')) current = 'entering';
  else if (!open && (phase === 'entering' || phase === 'open')) current = 'exiting';
  if (current !== phase) setPhase(current);

  const latest = useLatest({ time, onExited });
  useIsoLayoutEffect(() => {
    if (phase !== 'entering' && phase !== 'exiting') return;
    const configured = latest.current.time;
    const ms =
      typeof configured === 'number' ? (prefersReducedMotion() ? 0 : configured) : readTime(ref.current, configured);
    const finish = () => {
      setPhase(phase === 'entering' ? 'open' : 'closed');
      if (phase === 'exiting') latest.current.onExited?.();
    };
    if (ms <= 0) {
      finish();
      return;
    }
    const timer = window.setTimeout(finish, ms);
    return () => window.clearTimeout(timer);
  }, [phase, ref, latest]);

  const state: PresenceState = current === 'closed' ? 'exiting' : current;
  return { mounted: current !== 'closed', state };
}

/**
 * Returns `value` as it was in the last render before `hold` turned true. An overlay that exits
 * keeps showing what it showed when it closed (iX animates the element as it is), even when the
 * app clears the data behind it at the same moment (`title={selected?.name}`, then
 * `setSelected(null)`).
 */
export function useHeld<T>(value: T, hold: boolean): T {
  const held = useRef(value);
  // Recorded after commit, so a render that suspends or is thrown away (a transition) never
  // becomes the held value: it is always what the screen last showed while open.
  useIsoLayoutEffect(() => {
    if (!hold) held.current = value;
  });
  return hold ? held.current : value;
}
