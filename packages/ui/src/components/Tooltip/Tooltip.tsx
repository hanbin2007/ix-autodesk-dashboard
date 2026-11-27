import { cloneElement, isValidElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, MouseEvent, ReactElement, ReactNode, Ref } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { mergeRefs, useLatest } from '../../utils/hooks';
import { useFloatingPosition } from '../../utils/position';
import type { Placement } from '../../utils/position';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Tooltip.module.css';

interface TriggerProps {
  ref?: Ref<HTMLElement>;
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void;
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void;
  onFocus?: (event: FocusEvent<HTMLElement>) => void;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
  'aria-describedby'?: string;
  'aria-label'?: string;
}

export interface TooltipProps {
  /** Short supporting text. Never the only place important information lives. */
  content: ReactNode;
  /** One focusable element (a button, a link). */
  children: ReactElement<TriggerProps>;
  /** Preferred side; it flips when there is no room (iX default: top). */
  placement?: Placement;
  /** ms before showing on hover (iX default 0). Keyboard focus shows it at once. */
  delay?: number;
  /** ms before hiding once the pointer leaves (iX default 50). */
  hideDelay?: number;
  /** A bold title above the content (iX title-content, h5). */
  title?: ReactNode;
  /** An icon before the title (iX title-icon). */
  titleIcon?: IconName;
  disabled?: boolean;
}

/** iX keeps the arrow's tip this far from the anchor's edge: offset(12) minus half the arrow. */
const OFFSET = 12;

/** Shows a short hint on hover and keyboard focus. Required for icon-only controls. */
export function Tooltip({
  content,
  children,
  placement = 'top',
  delay = 0,
  hideDelay = 50,
  title,
  titleIcon,
  disabled,
}: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const floating = useFloatingPosition(open, anchorRef, floatingRef, placement, { offset: OFFSET });
  const valid = isValidElement(children);
  const childProps = useLatest(valid ? children.props : ({} as TriggerProps));
  const childRef = valid ? children.props.ref : undefined;
  // One merged ref per child ref: a new one each render would detach and re-attach both refs.
  const ref = useMemo(() => mergeRefs<HTMLElement>(anchorRef, childRef), [childRef]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  // Like iX's hide middleware: close once the anchor scrolls out of view.
  useEffect(() => {
    if (open && floating.anchorHidden) setOpen(false);
  }, [open, floating.anchorHidden]);

  if (!valid) return children;
  if (disabled || content == null || content === '') return children;

  const schedule = (next: boolean, wait: number) => {
    window.clearTimeout(timer.current);
    if (wait <= 0) setOpen(next);
    else timer.current = window.setTimeout(() => setOpen(next), wait);
  };
  // An icon button's tooltip repeats its accessible name: don't announce it twice.
  const repeatsName = typeof content === 'string' && content === children.props['aria-label'];

  const trigger = cloneElement(children, {
    ref,
    'aria-describedby': cx(children.props['aria-describedby'], open && !repeatsName && id) || undefined,
    onMouseEnter: (event: MouseEvent<HTMLElement>) => {
      childProps.current.onMouseEnter?.(event);
      schedule(true, delay);
    },
    onMouseLeave: (event: MouseEvent<HTMLElement>) => {
      childProps.current.onMouseLeave?.(event);
      schedule(false, hideDelay);
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      childProps.current.onFocus?.(event);
      if (event.currentTarget.matches(':focus-visible')) schedule(true, 0);
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      childProps.current.onBlur?.(event);
      schedule(false, 0);
    },
  });

  const side = floating.placement.split('-')[0] as 'top' | 'bottom' | 'left' | 'right';
  return (
    <>
      {trigger}
      {open && (
        <Portal>
          <div
            ref={floatingRef}
            id={id}
            role="tooltip"
            className={cx(styles.tooltip, styles[side])}
            style={{ ...floating.style, '--_arrow': `${floating.arrowOffset}px` } as CSSProperties}
          >
            <div className={styles.content}>
              {(title != null || titleIcon) && (
                <div className={styles.title}>
                  {titleIcon && <Icon name={titleIcon} size="md" className={styles.titleIcon} />}
                  {title != null && <span className="typography-h5">{title}</span>}
                </div>
              )}
              {content}
            </div>
            <span className={styles.arrow} aria-hidden="true" />
          </div>
        </Portal>
      )}
    </>
  );
}
