import { Children, createContext, isValidElement, useContext, useEffect, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { animate, readTime } from '../../utils/presence';
import { IconButton } from '../IconButton/IconButton';
import styles from './FlipTile.module.css';

export type FlipTileVariant =
  | 'filled'
  | 'outline'
  | 'accent'
  | 'information'
  | 'success'
  | 'caution'
  | 'warning'
  | 'danger'
  | 'critical'
  | 'neutral';

const ShownContext = createContext<number>(0);
const SideIndexContext = createContext<number | undefined>(undefined);

/* ------------------------------------------------------------------------------------------------
 * FlipTileContent (ix-flip-tile-content)
 * ---------------------------------------------------------------------------------------------- */

export interface FlipTileContentProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

/** One side of a flip tile (iX ix-flip-tile-content). Only the current side shows; the others stay mounted. */
export function FlipTileContent({ className, children, ref, ...rest }: FlipTileContentProps) {
  const shown = useContext(ShownContext);
  const position = useContext(SideIndexContext);
  return (
    <div ref={ref} className={cx(styles.side, styles.slotted, className)} hidden={position !== shown} {...rest}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * FlipTile (ix-flip-tile)
 * ---------------------------------------------------------------------------------------------- */

export interface FlipTileProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onToggle'> {
  /** filled (iX default) or outline for a neutral tile; a status for a colored frame and footer band. */
  variant?: FlipTileVariant;
  /** Height in px, or 'auto' (iX default 242). */
  height?: number | 'auto';
  /** Width in px, or 'auto' (iX default 256). */
  width?: number | 'auto';
  /** The side shown (controlled; iX `index`). */
  index?: number;
  defaultIndex?: number;
  /** The eye button asks for the next side (iX `toggle`). */
  onToggle?: (index: number) => void;
  /** Header text, body-lg-sbold, next to the eye button (iX `header` slot). */
  header?: ReactNode;
  /** Footer band, 48 px (iX `footer` slot). */
  footer?: ReactNode;
  /** Accessible name of the eye button. */
  ariaLabelEyeIconButton?: string;
  /** FlipTileContent elements, one per side. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const size = (value: number | 'auto') => (value === 'auto' ? 'auto' : `${value}px`);
const has = (node: ReactNode) => node !== undefined && node !== null && node !== false && node !== '';

/**
 * A tile with several sides (iX ix-flip-tile): the eye button in the header turns it over to the
 * next side. Status variants color the frame and the footer band.
 */
export function FlipTile({
  variant = 'filled',
  height = 242,
  width = 256,
  index: indexProp,
  defaultIndex = 0,
  onToggle,
  header,
  footer,
  ariaLabelEyeIconButton = 'Show the other side',
  children,
  className,
  style,
  ref,
  ...rest
}: FlipTileProps) {
  const [index, setIndex] = useControllableState(indexProp, defaultIndex, onToggle);
  const [shown, setShown] = useState(index);
  const containerRef = useRef<HTMLDivElement | null>(null);
  // iX isFlipAnimationActive: the eye button does nothing for 2 × Animation.defaultTime after a flip.
  const flipLockedUntil = useRef(0);

  let sideCount = 0;
  const content = Children.map(children, (child) => {
    if (isValidElement(child) && child.type === FlipTileContent) {
      const position = sideCount++;
      return <SideIndexContext.Provider value={position}>{child}</SideIndexContext.Provider>;
    }
    return child;
  });

  // iX doFlipAnimation: turn the tile once around its vertical axis over Animation.defaultTime,
  // ease-in-out (script, as in iX: the side swaps when the turn ends); the new side shows then.
  useEffect(() => {
    if (index === shown) return;
    const container = containerRef.current;
    const animation = animate(
      container,
      [
        { transform: 'rotateY(0)', offset: 0 },
        { transform: 'rotateY(90deg)', offset: 0.5 },
        { transform: 'rotateY(270deg)', offset: 0.51 },
        { transform: 'rotateY(360deg)', offset: 1 },
      ],
      { duration: readTime(container, '--theme-default-time'), easing: 'ease-in-out' },
    );
    if (!animation) {
      setShown(index);
      return;
    }
    animation.onfinish = () => setShown(index);
    // A new index during the turn only cancels it: the next run turns from the side still shown
    // to the new one, and a flip back (0, 1, 0) never shows side 1.
    return () => {
      animation.onfinish = null;
      animation.cancel();
    };
  }, [index, shown]);

  const flip = () => {
    const now = Date.now();
    if (now < flipLockedUntil.current) return;
    flipLockedUntil.current = now + 2 * readTime(containerRef.current, '--theme-default-time');
    setIndex(sideCount === 0 || index >= sideCount - 1 ? 0 : index + 1);
  };

  const sizing: CSSProperties = {
    height: size(height),
    minHeight: size(height),
    maxHeight: size(height),
    width: size(width),
    minWidth: size(width),
    maxWidth: size(width),
    ...style,
  };

  return (
    <div ref={ref} className={cx(styles.flipTile, styles[`variant-${variant}`], className)} style={sizing} {...rest}>
      <div ref={containerRef} className={styles.container}>
        <div className={styles.header}>
          <div className={styles.headerSlot}>{has(header) && <div className={styles.slotted}>{header}</div>}</div>
          <IconButton icon="eye" variant="tertiary" label={ariaLabelEyeIconButton} onClick={flip} />
        </div>
        <div className={styles.contentContainer}>
          <ShownContext.Provider value={shown}>{content}</ShownContext.Provider>
        </div>
        {has(footer) && (
          <div className={styles.footer}>
            <div className={styles.slotted}>{footer}</div>
          </div>
        )}
      </div>
    </div>
  );
}
