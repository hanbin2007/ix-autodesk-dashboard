import { useRef, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseTime, usePresence } from '../utils/presence';
import type { PresenceState } from '../utils/presence';
import { Blind } from './Blind/Blind';
import { Card } from './Card/Card';
import { CardAccordion } from './CardAccordion/CardAccordion';
import { EventList, EventListItem } from './EventList/EventList';
import { FlipTile, FlipTileContent } from './FlipTile/FlipTile';
import { Input } from './Input/Input';
import { MessageBar } from './MessageBar/MessageBar';
import { Modal } from './Modal/Modal';
import { ModalHeader, ModalShell, showMessage } from './Modal/ModalParts';
import type { MessageResult } from './Modal/ModalParts';
import { PushCard } from './PushCard/PushCard';
import { ToastProvider, useToast } from './Toast/Toast';
import type { ToastOptions } from './Toast/Toast';

/*
 * jsdom loads no stylesheet, so the time tokens don't resolve and every animation is 0 ms (the
 * other test files rely on that). These tests set a token on <html>, which jsdom passes down as a
 * custom property, to check what happens while an animation runs.
 */
const TOKENS = ['--theme-default-time', '--theme-medium-time', '--ix-toast--animation-duration'];
function setTime(name: string, value: string) {
  document.documentElement.style.setProperty(name, value);
}

function mockReducedMotion(): () => void {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion: reduce'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

interface AnimateCall {
  element: Element;
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  animation: Animation;
}

/** jsdom has no element.animate: record the calls and hand back an Animation stand-in. */
function mockAnimate(): AnimateCall[] {
  const calls: AnimateCall[] = [];
  Element.prototype.animate = function animate(this: Element, keyframes, options) {
    const animation = Object.assign(new EventTarget(), {
      cancel: vi.fn(),
      onfinish: null,
    }) as unknown as Animation;
    calls.push({
      element: this,
      keyframes: keyframes as Keyframe[],
      options: options as KeyframeAnimationOptions,
      animation,
    });
    return animation;
  } as typeof Element.prototype.animate;
  return calls;
}

/**
 * Ends a CSS animation. jsdom has no AnimationEvent, so React listens for the prefixed
 * webkitAnimationEnd there; send both names so this keeps working either way.
 */
function endAnimation(element: Element) {
  act(() => {
    element.dispatchEvent(new Event('animationend', { bubbles: true }));
  });
  act(() => {
    element.dispatchEvent(new Event('webkitAnimationEnd', { bubbles: true }));
  });
}

afterEach(() => {
  for (const token of TOKENS) document.documentElement.style.removeProperty(token);
  delete (Element.prototype as Partial<Element>).animate;
  vi.useRealTimers();
});

describe('presence', () => {
  it('reads CSS times', () => {
    expect(parseTime('150ms')).toBe(150);
    expect(parseTime(' 0.3s ')).toBe(300);
    expect(parseTime('0')).toBe(0);
    expect(parseTime('')).toBe(0);
    expect(parseTime('var(--x)')).toBe(0);
  });

  function Probe({ open, onExited }: { open: boolean; onExited?: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    const { mounted, state } = usePresence(open, ref, '--theme-medium-time', onExited);
    return mounted ? <div ref={ref} data-testid="probe" data-state={state} /> : null;
  }
  const probe = () => screen.queryByTestId('probe');
  const stateOf = (): PresenceState | undefined => (probe()?.getAttribute('data-state') as PresenceState) ?? undefined;

  it('enters, stays while it exits, then unmounts; opening again cancels the exit', () => {
    vi.useFakeTimers();
    setTime('--theme-medium-time', '300ms');
    const onExited = vi.fn();
    const { rerender } = render(<Probe open={false} onExited={onExited} />);
    expect(probe()).toBeNull();
    rerender(<Probe open onExited={onExited} />);
    expect(stateOf()).toBe('entering');
    act(() => vi.advanceTimersByTime(300));
    expect(stateOf()).toBe('open');
    rerender(<Probe open={false} onExited={onExited} />);
    expect(stateOf()).toBe('exiting');
    act(() => vi.advanceTimersByTime(150));
    rerender(<Probe open onExited={onExited} />);
    expect(stateOf()).toBe('entering');
    act(() => vi.advanceTimersByTime(1000));
    expect(stateOf()).toBe('open');
    expect(onExited).not.toHaveBeenCalled();
    rerender(<Probe open={false} onExited={onExited} />);
    act(() => vi.advanceTimersByTime(299));
    expect(stateOf()).toBe('exiting');
    act(() => vi.advanceTimersByTime(1));
    expect(probe()).toBeNull();
    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it('unmounts at once with a zero duration and under reduced motion', () => {
    const onExited = vi.fn();
    const { rerender } = render(<Probe open onExited={onExited} />);
    rerender(<Probe open={false} onExited={onExited} />);
    expect(probe()).toBeNull();
    expect(onExited).toHaveBeenCalledTimes(1);

    setTime('--theme-medium-time', '300ms');
    const restore = mockReducedMotion();
    try {
      rerender(<Probe open onExited={onExited} />);
      rerender(<Probe open={false} onExited={onExited} />);
      expect(probe()).toBeNull();
    } finally {
      restore();
    }
  });
});

describe('Modal motion', () => {
  function Harness({ onClose }: { onClose?: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <Modal
          open={open}
          onClose={() => {
            onClose?.();
            setOpen(false);
          }}
          title="Stop line 3?"
        >
          Running orders will pause.
        </Modal>
      </>
    );
  }

  it('keeps a closing dialog on the page until its slide-out ends, with focus back at once', () => {
    vi.useFakeTimers();
    setTime('--theme-medium-time', '300ms');
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    act(() => trigger.focus());
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Stop line 3?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveFocus();
    // Still there, sliding out and out of reach.
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('inert');
    expect(dialog.parentElement).toHaveClass('exiting');
    act(() => vi.advanceTimersByTime(299));
    expect(dialog).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(dialog).not.toBeInTheDocument();
  });

  it('keeps showing what it showed while it slides out, when the app clears the data at once', () => {
    vi.useFakeTimers();
    setTime('--theme-medium-time', '300ms');
    function Picker() {
      const [selected, setSelected] = useState<string | null>('WO-1042');
      return (
        <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected ?? ''}>
          {selected && `Delete ${selected}?`}
        </Modal>
      );
    }
    render(<Picker />);
    const dialog = screen.getByRole('dialog', { name: 'WO-1042' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close dialog' }));
    expect(dialog).toHaveAttribute('inert');
    expect(dialog).toHaveTextContent('WO-1042');
    expect(dialog).toHaveTextContent('Delete WO-1042?');
  });

  it('closes at once when the time token is 0 or missing', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('skips the slide-out with disableAnimation and reports when the shell has left', () => {
    vi.useFakeTimers();
    setTime('--theme-medium-time', '300ms');
    const onExited = vi.fn();
    const { rerender } = render(
      <ModalShell open onClose={() => {}} onExited={onExited} disableAnimation>
        <ModalHeader>Export</ModalHeader>
      </ModalShell>,
    );
    rerender(
      <ModalShell open={false} onClose={() => {}} onExited={onExited} disableAnimation>
        <ModalHeader>Export</ModalHeader>
      </ModalShell>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it('removes a message dialog from the page once it has slid out', async () => {
    vi.useFakeTimers();
    setTime('--theme-medium-time', '300ms');
    let answer: Promise<MessageResult> | undefined;
    await act(async () => {
      answer = showMessage.information('Line 3 stopped', 'Restart it from the line page.', 'OK');
    });
    const dialog = screen.getByRole('alertdialog', { name: 'Line 3 stopped' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    await expect(answer).resolves.toEqual({ type: 'close', actionId: 'okay', payload: undefined });
    expect(dialog).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(300));
    expect(dialog).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(document.querySelector('[data-ixa-detached]')).toBeNull();
  });
});

describe('Toast motion', () => {
  function Trigger(options: ToastOptions) {
    const toast = useToast();
    return <button onClick={() => toast.show(options)}>Show</button>;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    setTime('--ix-toast--animation-duration', '300ms');
  });

  it('fades out after its time, then goes on animationend or after the fade plus 50 ms', () => {
    render(
      <ToastProvider>
        <Trigger title="Exported" duration={40} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    const toast = screen.getByRole('group', { name: 'Exported' });
    expect(toast).not.toHaveClass('closing');
    act(() => vi.advanceTimersByTime(40));
    expect(toast).toHaveClass('closing');
    act(() => vi.advanceTimersByTime(349));
    expect(toast).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(toast).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    act(() => vi.advanceTimersByTime(40));
    const second = screen.getByRole('group', { name: 'Exported' });
    endAnimation(second);
    expect(second).not.toBeInTheDocument();
  });

  it('goes at once from its close button, as in iX', () => {
    render(
      <ToastProvider>
        <Trigger title="Saved" duration={0} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close notification' }));
    expect(screen.queryByRole('group', { name: 'Saved' })).not.toBeInTheDocument();
  });
});

describe('MessageBar motion', () => {
  it('fades out before it reports the close', () => {
    vi.useFakeTimers();
    setTime('--theme-medium-time', '300ms');
    const onClose = vi.fn();
    render(<MessageBar onClose={onClose}>Sync failed.</MessageBar>);
    const bar = screen.getByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
    expect(bar).toHaveClass('closing');
    expect(onClose).not.toHaveBeenCalled();
    endAnimation(bar);
    expect(onClose).toHaveBeenCalledTimes(1);
    // Kept by the parent: it shows again.
    expect(bar).not.toHaveClass('closing');

    // Without an animationend, the fade time plus 50 ms.
    fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
    act(() => vi.advanceTimersByTime(349));
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('closes at once without a fade time', () => {
    const onClose = vi.fn();
    render(<MessageBar onClose={onClose}>Sync failed.</MessageBar>);
    fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Blind motion', () => {
  it('keeps the content box for its padding transition and hides the children at once', () => {
    render(
      <Blind title="Drive parameters">
        <p>Rated speed</p>
      </Blind>,
    );
    const region = screen.getByRole('region', { name: 'Drive parameters' });
    expect(region).not.toHaveClass('hide');
    fireEvent.click(screen.getByRole('button', { name: 'Drive parameters' }));
    expect(region).toBeInTheDocument();
    expect(region).toHaveClass('hide');
    expect(region).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Rated speed')).not.toBeVisible();
  });
});

describe('CardAccordion', () => {
  it('starts open, as iX, and folds its content away from the expand button', () => {
    const onExpandedChange = vi.fn();
    render(
      <CardAccordion expandLabel="Spindle details" onExpandedChange={onExpandedChange}>
        <p>Last service 12 Oct</p>
      </CardAccordion>,
    );
    const button = screen.getByRole('button', { name: 'Spindle details' });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const content = document.getElementById(button.getAttribute('aria-controls')!)!;
    expect(content).toContainElement(screen.getByText('Last service 12 Oct'));
    expect(content).toHaveClass('show');
    expect(content).not.toHaveAttribute('inert');

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(content).not.toHaveClass('show');
    expect(content).toHaveAttribute('inert');
    expect(onExpandedChange).toHaveBeenLastCalledWith(false);
  });

  it('can be controlled', () => {
    const onExpandedChange = vi.fn();
    const { rerender } = render(
      <CardAccordion expanded={false} onExpandedChange={onExpandedChange}>
        Details
      </CardAccordion>,
    );
    const button = screen.getByRole('button', { name: 'Show details' });
    fireEvent.click(button);
    expect(onExpandedChange).toHaveBeenCalledWith(true);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    rerender(
      <CardAccordion expanded onExpandedChange={onExpandedChange}>
        Details
      </CardAccordion>,
    );
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('sits in a Card: follows its chrome and keeps clicks to itself', () => {
    const onCardClick = vi.fn();
    const { container, rerender } = render(
      <Card onClick={onCardClick}>
        <CardAccordion>Details</CardAccordion>
      </Card>,
    );
    const accordion = () => container.querySelector('.cardAccordion');
    // Our Card is filled by default; the accordion takes the filled chrome with it.
    expect(accordion()).toHaveClass('filled');
    const button = screen.getByRole('button', { name: 'Show details' });
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(onCardClick).not.toHaveBeenCalled();

    rerender(
      <Card outline>
        <CardAccordion>Details</CardAccordion>
      </Card>,
    );
    expect(accordion()).not.toHaveClass('filled');
    rerender(
      <Card outline>
        <CardAccordion outline={false}>Details</CardAccordion>
      </Card>,
    );
    expect(accordion()).toHaveClass('filled');
  });

  it('is the expandable part of the push card', () => {
    render(
      <PushCard notification={4} heading="Open alarms" expandLabel="Show open alarms">
        <p>Weld cell B</p>
      </PushCard>,
    );
    const button = screen.getByRole('button', { name: 'Show open alarms' });
    // iX push-card starts closed.
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(button.getAttribute('aria-controls')!)).toContainElement(screen.getByText('Weld cell B'));
  });

  describe('scrolling the opened area into view', () => {
    const TOKEN = '--ix-card-accordion-content--transition-duration';
    let scroll: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      setTime(TOKEN, '150ms');
      scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
      // The area ends below the 768 px window.
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 900, bottom: 1140 } as DOMRect);
    });
    afterEach(() => {
      document.documentElement.style.removeProperty(TOKEN);
      vi.restoreAllMocks();
    });

    it('scrolls after a click opened it, and not once it closed again or unmounted', () => {
      const { unmount } = render(<CardAccordion defaultExpanded={false}>Details</CardAccordion>);
      const button = screen.getByRole('button', { name: 'Show details' });
      fireEvent.click(button);
      act(() => vi.advanceTimersByTime(149));
      expect(scroll).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenLastCalledWith(false);

      fireEvent.click(button); // closes
      fireEvent.click(button); // opens: the wait starts
      act(() => vi.advanceTimersByTime(100));
      fireEvent.click(button); // closes before the wait is over
      act(() => vi.advanceTimersByTime(500));
      expect(scroll).toHaveBeenCalledTimes(1);

      fireEvent.click(button); // opens
      unmount();
      act(() => vi.advanceTimersByTime(500));
      expect(scroll).toHaveBeenCalledTimes(1);
    });

    it('does not scroll when a controlled parent refuses to open it', async () => {
      const { rerender } = render(
        <CardAccordion expanded={false} onExpandedChange={() => {}}>
          Details
        </CardAccordion>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
      act(() => vi.advanceTimersByTime(500));
      expect(scroll).not.toHaveBeenCalled();
      // The refused click is forgotten: opening it later from the app doesn't scroll either.
      await act(async () => {});
      rerender(
        <CardAccordion expanded onExpandedChange={() => {}}>
          Details
        </CardAccordion>,
      );
      act(() => vi.advanceTimersByTime(500));
      expect(scroll).not.toHaveBeenCalled();
    });
  });
});

describe('FlipTile motion', () => {
  const tile = (index: number) => (
    <FlipTile index={index}>
      <FlipTileContent>Front</FlipTileContent>
      <FlipTileContent>Back</FlipTileContent>
    </FlipTile>
  );
  const finish = (animation: Animation) =>
    act(() => {
      animation.onfinish?.call(animation, new Event('finish') as AnimationPlaybackEvent);
    });

  it('shows the new side when the turn ends', () => {
    setTime('--theme-default-time', '150ms');
    const calls = mockAnimate();
    const { rerender } = render(tile(0));
    rerender(tile(1));
    expect(calls).toHaveLength(1);
    expect(screen.getByText('Front')).toBeVisible();
    finish(calls[0]!.animation);
    expect(screen.getByText('Back')).toBeVisible();
    expect(screen.getByText('Front')).not.toBeVisible();
  });

  it('stays on the shown side when a flip back cancels the turn', () => {
    setTime('--theme-default-time', '150ms');
    const calls = mockAnimate();
    const { rerender } = render(tile(0));
    rerender(tile(1));
    expect(calls).toHaveLength(1);
    rerender(tile(0));
    expect(calls[0]!.animation.cancel).toHaveBeenCalled();
    expect(screen.getByText('Front')).toBeVisible();
    expect(screen.getByText('Back')).not.toBeVisible();
    // The cancelled side never shows, and no second turn starts.
    expect(calls).toHaveLength(1);
  });

  it('turns on from the shown side when the index changes again during a turn', () => {
    setTime('--theme-default-time', '150ms');
    const calls = mockAnimate();
    const { rerender } = render(
      <FlipTile index={0}>
        <FlipTileContent>One</FlipTileContent>
        <FlipTileContent>Two</FlipTileContent>
        <FlipTileContent>Three</FlipTileContent>
      </FlipTile>,
    );
    rerender(
      <FlipTile index={1}>
        <FlipTileContent>One</FlipTileContent>
        <FlipTileContent>Two</FlipTileContent>
        <FlipTileContent>Three</FlipTileContent>
      </FlipTile>,
    );
    rerender(
      <FlipTile index={2}>
        <FlipTileContent>One</FlipTileContent>
        <FlipTileContent>Two</FlipTileContent>
        <FlipTileContent>Three</FlipTileContent>
      </FlipTile>,
    );
    expect(calls).toHaveLength(2);
    expect(screen.getByText('One')).toBeVisible();
    finish(calls[1]!.animation);
    expect(screen.getByText('Three')).toBeVisible();
    expect(screen.getByText('Two')).not.toBeVisible();
  });
});

describe('EventList animated', () => {
  function Rows({ count }: { count: number }) {
    return (
      <EventList animated aria-label="Events">
        {Array.from({ length: count }, (_, index) => (
          <EventListItem key={index}>Event {index + 1}</EventListItem>
        ))}
      </EventList>
    );
  }

  it('fades the rows in one after another, and again after a short fade-out when rows change', async () => {
    const calls = mockAnimate();
    const { rerender } = render(<Rows count={3} />);
    expect(calls.map((call) => [call.options.delay, call.options.duration])).toEqual([
      [0, 150],
      [80, 230],
      [160, 310],
    ]);
    expect(calls[0]!.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(calls[0]!.options.easing).toBe('cubic-bezier(0.33, 0.67, 0.67, 1)');

    calls.length = 0;
    await act(async () => rerender(<Rows count={4} />));
    expect(calls).toHaveLength(1);
    expect(calls[0]!.element).toBe(screen.getByRole('list', { name: 'Events' }));
    expect(calls[0]!.keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(calls[0]!.options.duration).toBe(50);

    act(() => {
      calls[0]!.animation.dispatchEvent(new Event('finish'));
    });
    expect(calls.slice(1).map((call) => call.options.delay)).toEqual([0, 80, 160, 240]);
  });

  it('does not move under reduced motion, or without `animated`', () => {
    const calls = mockAnimate();
    render(
      <EventList aria-label="Plain">
        <EventListItem>Event</EventListItem>
      </EventList>,
    );
    const restore = mockReducedMotion();
    try {
      render(<Rows count={2} />);
    } finally {
      restore();
    }
    expect(calls).toHaveLength(0);
  });
});

describe('Input allowedCharactersPattern', () => {
  it('refuses a character the pattern does not allow and shakes the field', () => {
    setTime('--theme-default-time', '150ms');
    const calls = mockAnimate();
    render(<Input label="Batch" allowedCharactersPattern="[0-9]" />);
    const input = screen.getByRole('textbox', { name: 'Batch' });
    expect(fireEvent.keyDown(input, { key: '7' })).toBe(true);
    expect(calls).toHaveLength(0);
    expect(fireEvent.keyDown(input, { key: 'x' })).toBe(false);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.element).toBe(input);
    expect(calls[0]!.keyframes.map((frame) => frame.transform)).toEqual([
      'translateX(0px)',
      'translateX(-5px)',
      'translateX(5px)',
      'translateX(-2.5px)',
      'translateX(2.5px)',
      'translateX(0px)',
    ]);
    expect(calls[0]!.options).toMatchObject({ duration: 150, iterations: 3, easing: 'cubic-bezier(0.37, 0, 0.63, 1)' });
    // Shortcuts and editing keys pass.
    expect(fireEvent.keyDown(input, { key: 'Backspace' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'a', ctrlKey: true })).toBe(true);
  });
});
