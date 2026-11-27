import { useId, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { useFocusTrap, useScrollLock } from '../../utils/hooks';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Drawer.module.css';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Extra header controls, left of the close button. */
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Width in px, or any CSS width (iX pane sizes: 240px, 320px, 360px, 480px, 600px, 33%, 50%). */
  width?: number | string;
  /** An icon before the title (iX pane icon). */
  icon?: IconName;
  /** Drop the body padding (for edge-to-edge content such as a table). */
  noPadding?: boolean;
}

/**
 * A side panel for the details of one object, over the page: an iX floating pane on the right
 * (background-1, shadow-40, h4 heading, close button) that works as a modal dialog.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  actions,
  children,
  footer,
  width = 480,
  icon,
  noPadding,
}: DrawerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, panelRef);
  useScrollLock(open);
  if (!open) return null;

  const size = typeof width === 'number' ? `${width}px` : width;
  return (
    <Portal>
      <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <aside
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={styles.pane}
          style={{ '--_width': size } as CSSProperties}
          onKeyDown={(event) => {
            // An Escape a control inside already used (closing a group, a menu) isn't for the drawer.
            if (event.key === 'Escape' && !event.defaultPrevented) {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }
          }}
        >
          <header className={styles.title}>
            <div className={styles.titleText}>
              {icon && <Icon name={icon} size="md" className={styles.paneIcon} />}
              <div className={styles.headings}>
                <h2 id={titleId} className={cx(styles.heading, 'typography-h4')}>
                  {title}
                </h2>
                {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
              </div>
            </div>
            {actions && <div className={styles.actions}>{actions}</div>}
            <IconButton
              icon="close"
              label="Close panel"
              variant="subtle-tertiary"
              iconColor="--si-sys-color-text-secondary"
              noTooltip
              className={styles.close}
              onClick={onClose}
            />
          </header>
          <div className={cx(styles.content, noPadding && styles.noPadding)}>{children}</div>
          {footer && <footer className={styles.footer}>{footer}</footer>}
        </aside>
      </div>
    </Portal>
  );
}
