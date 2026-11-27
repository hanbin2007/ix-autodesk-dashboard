import { useId, useRef } from 'react';
import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState, useIsoLayoutEffect } from '../../utils/hooks';
import { readTime } from '../../utils/presence';
import { useCardOutline } from '../Card/Card';
import { Icon } from '../Icon/Icon';
import styles from './CardAccordion.module.css';

export interface CardAccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The content of the area that opens (iX default slot). It brings its own padding. */
  children?: ReactNode;
  /** Whether the content shows (controlled). iX `collapse`, the other way round. */
  expanded?: boolean;
  /** Start open (default true, as iX `collapse` defaults to false). */
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /**
   * iX `outline`: outline chrome draws a border-3 frame around the open content; filled has no
   * frame and rounds the bar's bottom corners while closed. Default: the Card's own chrome
   * (outline outside a Card, as iX).
   */
  outline?: boolean;
  /** Accessible name of the expand button (iX `ariaLabelExpandButton`). */
  expandLabel?: string;
  ref?: Ref<HTMLDivElement>;
}

/**
 * iX ix-card-accordion: a 36px bar with a chevron at the bottom of a card that opens a 240px area
 * below it (the height animates, the content fades in). Put it last inside a Card.
 */
export function CardAccordion({
  children,
  expanded,
  defaultExpanded = true,
  onExpandedChange,
  outline,
  expandLabel = 'Show details',
  className,
  ref,
  ...rest
}: CardAccordionProps) {
  const [open, setOpen] = useControllableState(expanded, defaultExpanded, onExpandedChange);
  const cardOutline = useCardOutline();
  const isOutline = outline ?? cardOutline ?? true;
  const contentId = useId();
  const contentRef = useRef<HTMLDivElement | null>(null);
  /** The expand button asked to open; the scroll waits until the area has really opened. */
  const revealOnOpen = useRef(false);

  // iX scrollExpandedContentIntoView: once the area has opened after a click, bring its bottom
  // into view. It starts only when the expansion is committed (a controlled parent may refuse
  // it), and closing or unmounting cancels it.
  useIsoLayoutEffect(() => {
    const requested = revealOnOpen.current;
    revealOnOpen.current = false;
    if (!open || !requested) return;
    const wait = readTime(contentRef.current, '--ix-card-accordion-content--transition-duration');
    const timer = window.setTimeout(() => {
      const content = contentRef.current;
      if (content && content.getBoundingClientRect().bottom > window.innerHeight) content.scrollIntoView(false);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <div ref={ref} className={cx(styles.cardAccordion, !isOutline && styles.filled, className)} {...rest}>
      <button
        type="button"
        className={cx(styles.expandAction, open && styles.show)}
        aria-expanded={open}
        aria-controls={contentId}
        aria-label={expandLabel}
        onClick={(event) => {
          // iX stops the click here, so a clickable card around it doesn't react.
          event.stopPropagation();
          revealOnOpen.current = !open;
          setOpen(!open);
          // A refused expansion renders nothing: drop the request after React has handled the
          // click (its update runs first, in the microtask queued by setOpen), so a later open
          // by the app doesn't scroll.
          if (!open) {
            queueMicrotask(() => {
              revealOnOpen.current = false;
            });
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
        }}
      >
        <Icon name="chevron-down-small" size="md" className={cx(styles.expandIcon, open && styles.show)} />
      </button>
      <div
        ref={contentRef}
        id={contentId}
        className={cx(styles.expandContent, open && styles.show)}
        // Closed, the area is 0px tall but still there (it animates); keep it out of reach.
        inert={!open || undefined}
      >
        <div className={styles.expandContentInner}>
          <div className={styles.expandContentBody}>{children}</div>
          <div className={styles.expandContentFooter} />
        </div>
      </div>
    </div>
  );
}
