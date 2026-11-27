import { createContext, useContext, useEffect, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { animate, Easing } from '../../utils/presence';
import { Icon } from '../Icon/Icon';
import type { Status } from '../StatusLabel/StatusLabel';
import styles from './EventList.module.css';

interface EventListContextValue {
  chevron?: boolean;
  variant?: 'outline' | 'filled';
}

const EventListContext = createContext<EventListContextValue>({});

export interface EventListProps extends HTMLAttributes<HTMLUListElement> {
  /** iX `compact`: rows touch, with square corners. */
  compact?: boolean;
  /**
   * iX `item-height`: S (default, as in iX) is one 40px line; L is 96px for two or three lines;
   * `auto` (an addition) rows are at least 40px and grow with their content.
   */
  itemHeight?: 'S' | 'L' | 'auto';
  /** Show a chevron on every row (iX `chevron`). Clickable rows always show one. */
  chevron?: boolean;
  /** Default row look for the list's items (iX item `variant`): outline (default) or filled. */
  variant?: 'outline' | 'filled';
  /**
   * iX `animated`: the rows fade in one after another when the list shows, and again (after a
   * short fade-out of the list) whenever rows are added or removed. Off by default, as in iX.
   */
  animated?: boolean;
}

/** iX EventList.fadeOutDuration and fadeInDuration (ms), and the delay between rows. */
const FADE_OUT_MS = 50;
const FADE_IN_MS = 150;
const STAGGER_MS = 80;

/**
 * iX event-list `animated` (triggerFadeIn / triggerFadeOut). In script, as iX does it: the rows'
 * delays come from their order in the page and the run starts from a DOM change, which a
 * stylesheet can't express. Each row fades 0 → 1 over 150 ms plus its delay of 80 ms per row
 * (ease-out-quad); a change first fades the whole list 1 → 0 over 50 ms. Reduced motion: nothing moves.
 */
function useAnimatedRows(list: HTMLUListElement | null, animated: boolean): void {
  useEffect(() => {
    if (!animated || !list) return;
    const running = new Set<Animation>();
    const track = (animation: Animation | null) => {
      if (!animation) return;
      running.add(animation);
      animation.addEventListener('finish', () => running.delete(animation));
    };
    // iX animate() stops a running animation of the same property before starting the next.
    const stopAll = () => {
      running.forEach((animation) => animation.cancel());
      running.clear();
    };
    const fadeIn = () => {
      Array.from(list.children).forEach((row, index) => {
        const delay = index * STAGGER_MS;
        track(
          animate(row, [{ opacity: 0 }, { opacity: 1 }], {
            duration: FADE_IN_MS + delay,
            delay,
            easing: Easing.easeOutQuad,
          }),
        );
      });
    };
    fadeIn();
    const observer = new MutationObserver(() => {
      stopAll();
      const fadeOut = animate(list, [{ opacity: 1 }, { opacity: 0 }], {
        duration: FADE_OUT_MS,
        easing: Easing.easeOutQuad,
      });
      if (!fadeOut) {
        fadeIn();
        return;
      }
      track(fadeOut);
      fadeOut.addEventListener('finish', fadeIn);
    });
    observer.observe(list, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      stopAll();
    };
  }, [list, animated]);
}

/** A list of events with a colored status edge (iX event list). Write the text so it reads without the color. */
export function EventList({
  compact,
  itemHeight = 'S',
  chevron,
  variant,
  animated = false,
  className,
  ...rest
}: EventListProps) {
  const [list, setList] = useState<HTMLUListElement | null>(null);
  useAnimatedRows(list, animated);
  return (
    <EventListContext.Provider value={{ chevron, variant }}>
      <ul
        ref={setList}
        className={cx(
          styles.list,
          compact && styles.compact,
          itemHeight === 'S' && styles.sizeS,
          itemHeight === 'L' && styles.sizeL,
          className,
        )}
        {...rest}
      />
    </EventListContext.Provider>
  );
}

export interface EventListItemProps extends Omit<HTMLAttributes<HTMLLIElement>, 'onClick'> {
  /** Status that colors the edge. Without it the edge is an empty frame (iX item without `item-color`). */
  status?: Status;
  /** A custom edge color instead of a status, e.g. `var(--si-sys-color-data-categorical-3)`. */
  color?: string;
  selected?: boolean;
  disabled?: boolean;
  /** outline (iX default): border-3 frame on a transparent row · filled: background-1 row. */
  variant?: 'outline' | 'filled';
  /** Show the chevron without making the row clickable. */
  chevron?: boolean;
  /** Makes the row a button and shows a chevron. */
  onClick?: () => void;
  children: ReactNode;
}

export function EventListItem({
  status,
  color,
  selected,
  disabled,
  variant,
  chevron,
  onClick,
  children,
  className,
  ...rest
}: EventListItemProps) {
  const list = useContext(EventListContext);
  const look = variant ?? list.variant ?? 'outline';
  const showChevron = Boolean(onClick) || (chevron ?? list.chevron);
  const empty = !status && !color;
  const inner = (
    <>
      <span
        className={cx(styles.indicator, status && styles[status], empty && styles.indicatorEmpty)}
        style={color ? { backgroundColor: color } : undefined}
        aria-hidden="true"
      />
      <span className={styles.container}>
        <span className={styles.content}>{children}</span>
        {showChevron && <Icon name="chevron-right" size="md" className={styles.chevron} />}
      </span>
    </>
  );
  return (
    <li
      className={cx(
        styles.item,
        styles[look],
        selected && styles.selected,
        disabled && styles.disabled,
        onClick && styles.clickable,
        className,
      )}
      {...rest}
    >
      {onClick ? (
        <button type="button" className={styles.row} onClick={onClick} disabled={disabled} aria-current={selected || undefined}>
          {inner}
        </button>
      ) : (
        <div className={styles.row} aria-disabled={disabled || undefined}>
          {inner}
        </div>
      )}
    </li>
  );
}
