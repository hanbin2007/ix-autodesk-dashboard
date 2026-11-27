import { Children, isValidElement, useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState, useIsoLayoutEffect } from '../../utils/hooks';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './CardList.module.css';

export type CardListStyle = 'stack' | 'scroll';

export interface CardListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Title of the list, next to the collapse button. */
  label?: string;
  /** Whether the cards are hidden (controlled; iX `collapse`). */
  collapse?: boolean;
  defaultCollapse?: boolean;
  /** The collapse button was pressed (iX `collapseChanged`). */
  onCollapseChange?: (collapsed: boolean) => void;
  /** stack (iX default): cards wrap onto rows. scroll: one row that scrolls sideways. */
  listStyle?: CardListStyle;
  /** Cards shown before "Show all" (iX: 12). */
  maxVisibleCards?: number;
  /** Number shown in "Show all (n)"; defaults to the number of cards. */
  showAllCount?: number;
  /** Hide the "Show all" button. */
  hideShowAll?: boolean;
  /** Show every card: no limit and no "more cards" end card. */
  suppressOverflowHandling?: boolean;
  i18nShowAll?: string;
  i18nShowLess?: string;
  i18nMoreCards?: string;
  /** Accessible name of the collapse button (default "Collapse card list" / "Expand card list"). */
  ariaLabelExpandButton?: string;
  /** "Show all" was pressed (iX `showAllClick`). Call `event.preventDefault()` to handle it yourself, e.g. navigate. */
  onShowAllClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** The "more cards" end card was pressed (iX `showMoreCardClick`). `preventDefault()` keeps the list as it is. */
  onShowMoreCardClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** The cards: Card, PushCard, ActionCard. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** Width of the fade at a scrolled edge (iX: 80 px). */
const FADE = 80;

/**
 * A titled row or grid of cards (iX ix-card-list): collapse button, title and "Show all" on top;
 * after `maxVisibleCards` an accent end card reveals the rest. `listStyle="scroll"` keeps one row
 * that scrolls sideways with faded edges.
 */
export function CardList({
  label,
  collapse,
  defaultCollapse = false,
  onCollapseChange,
  listStyle = 'stack',
  maxVisibleCards = 12,
  showAllCount,
  hideShowAll = false,
  suppressOverflowHandling = false,
  i18nShowAll = 'Show all',
  i18nShowLess = 'Show less',
  i18nMoreCards = 'There are more cards available',
  ariaLabelExpandButton,
  onShowAllClick,
  onShowMoreCardClick,
  children,
  className,
  ref,
  ...rest
}: CardListProps) {
  const [collapsed, setCollapsed] = useControllableState(collapse, defaultCollapse, onCollapseChange);
  const [showingAll, setShowingAll] = useState(false);
  const [edges, setEdges] = useState({ left: false, right: false });
  const contentRef = useRef<HTMLDivElement | null>(null);
  const collapseButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusFrom = useRef<number | null>(null);

  const cards = Children.toArray(children);
  const limit = suppressOverflowHandling || showingAll ? cards.length : maxVisibleCards;
  const hiddenCount = Math.max(cards.length - limit, 0);
  const showMoreCard = !suppressOverflowHandling && hiddenCount > 0;
  const counter = showAllCount ?? cards.length;

  const detectOverflow = useCallback(() => {
    const element = contentRef.current;
    if (!element) return;
    const left = element.scrollLeft > 0;
    const right = element.scrollWidth - element.scrollLeft - element.clientWidth > 0;
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useIsoLayoutEffect(() => {
    detectOverflow();
  }, [detectOverflow, cards.length, limit, listStyle]);

  useEffect(() => {
    const element = contentRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(detectOverflow);
    observer.observe(element);
    return () => observer.disconnect();
  }, [detectOverflow]);

  // After "Show all", move the focus to the first card that just appeared (as iX).
  useIsoLayoutEffect(() => {
    if (focusFrom.current === null) return;
    const from = focusFrom.current;
    focusFrom.current = null;
    const slot = contentRef.current?.querySelector<HTMLElement>(`[data-card-index="${from}"]`);
    const first = slot?.firstElementChild as HTMLElement | null | undefined;
    if (!first) return;
    const focusable =
      first.matches('button, [tabindex]:not([tabindex="-1"]), a[href]') ? first : first.querySelector<HTMLElement>('button:not([disabled]), [tabindex]:not([tabindex="-1"]), a[href]');
    if (focusable) {
      focusable.focus();
      return;
    }
    first.setAttribute('tabindex', '-1');
    first.focus();
    first.removeAttribute('tabindex');
  });

  const toggleCollapsed = () => {
    const next = !collapsed;
    if (next && contentRef.current?.contains(document.activeElement)) collapseButtonRef.current?.focus();
    setCollapsed(next);
  };

  const toggleShowAll = () => {
    if (!showingAll && hiddenCount > 0) focusFrom.current = maxVisibleCards;
    setShowingAll(!showingAll);
  };

  const ariaLabel = ariaLabelExpandButton?.trim() ? ariaLabelExpandButton : collapsed ? 'Expand card list' : 'Collapse card list';
  const fade: CSSProperties | undefined =
    listStyle === 'scroll'
      ? ({
          '--ix-card-list--overflow': `linear-gradient(90deg, transparent 0px, black ${edges.left ? FADE : 0}px, black calc(100% - ${edges.right ? FADE : 0}px), transparent 100%)`,
        } as CSSProperties)
      : undefined;

  return (
    <div ref={ref} className={cx(styles.cardList, className)} {...rest}>
      {(label || ariaLabelExpandButton?.trim()) && (
        <div className={styles.title}>
          <IconButton
            ref={collapseButtonRef}
            icon="chevron-up"
            label={ariaLabel}
            variant="subtle-tertiary"
            iconColor="--si-sys-color-text-primary"
            aria-expanded={!collapsed}
            noTooltip
            className={cx(styles.titleButton, collapsed && styles.titleButtonCollapsed)}
            onClick={toggleCollapsed}
          />
          <span className={styles.label}>{label}</span>
          {!hideShowAll && (
            <Button
              variant="tertiary"
              className={styles.showAll}
              onClick={(event) => {
                onShowAllClick?.(event);
                if (!event.defaultPrevented) toggleShowAll();
              }}
            >
              {showingAll ? i18nShowLess : `${i18nShowAll} (${counter})`}
            </Button>
          )}
        </div>
      )}
      <div className={styles.overflow} style={fade}>
        <div
          ref={contentRef}
          className={cx(
            styles.content,
            collapsed && styles.contentCollapsed,
            listStyle === 'stack' ? styles.stack : styles.scroll,
          )}
          inert={collapsed || undefined}
          onScroll={detectOverflow}
        >
          {cards.map((card, i) => (
            <div key={isValidElement(card) && card.key !== null ? card.key : i} data-card-index={i} style={{ display: i < limit ? 'contents' : 'none' }}>
              {card}
            </div>
          ))}
          {showMoreCard && (
            <button
              type="button"
              className={styles.showMoreCard}
              aria-label={`${i18nMoreCards} (${hiddenCount})`}
              onClick={(event) => {
                onShowMoreCardClick?.(event);
                if (!event.defaultPrevented) toggleShowAll();
              }}
            >
              <span className={styles.showMoreContent}>
                <Icon name="more-menu" className={styles.showMoreIcon} />
                <span className={styles.showMoreText}>
                  {i18nMoreCards} ({hiddenCount})
                </span>
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
