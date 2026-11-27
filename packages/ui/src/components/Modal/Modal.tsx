import { useId, useRef } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { getFocusable, useFocusTrap, useIsoLayoutEffect, useScrollLock } from '../../utils/hooks';
import { useHeld, usePresence } from '../../utils/presence';
import { Button } from '../Button/Button';
import type { ButtonVariant } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Modal.module.css';

/** iX modal widths in px, plus full width (95 %) and full screen. */
export type ModalSize = '360' | '480' | '600' | '720' | '840' | 'full-width' | 'full-screen';

const SIZE_ALIAS: Record<ModalSize | 'sm' | 'md' | 'lg', ModalSize> = {
  '360': '360',
  '480': '480',
  '600': '600',
  '720': '720',
  '840': '840',
  'full-width': 'full-width',
  'full-screen': 'full-screen',
  sm: '480',
  md: '600',
  lg: '840',
};

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Short text under the title. */
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons, right-aligned. Primary action last. */
  footer?: ReactNode;
  /** iX widths ('360' to '840', 'full-width', 'full-screen'), or sm = '480', md = '600' (default), lg = '840'. */
  size?: ModalSize | 'sm' | 'md' | 'lg';
  /** Close when the backdrop is clicked (default true). Turn off for forms with unsaved input. */
  closeOnBackdrop?: boolean;
  /** Element to focus on open (default: the first focusable element). */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Wrap the body and footer in a <form> and call this on submit. */
  onSubmit?: () => void;
  /** `alertdialog` for a dialog that asks the user to confirm something (ConfirmDialog uses it). */
  role?: 'dialog' | 'alertdialog';
  /** Center the dialog vertically. By default it sits near the top, as in iX. */
  centered?: boolean;
  /** A 32px icon left of the title (iX modal-header icon); the body and footer indent to match. */
  icon?: IconName;
  /** Color of the icon: a token name (`--si-sys-color-text-warning`) or any CSS color. */
  iconColor?: string;
  /** Hide the close button (the dialog still closes on Escape). */
  hideClose?: boolean;
}

/**
 * A dialog over the backdrop (iX ix-modal with ix-modal-header, -content and -footer). Traps
 * focus, closes on Escape, gives focus back on close. Floating layer: background-3 with shadow-40.
 */
export function Modal(props: ModalProps) {
  const { open, onClose, initialFocusRef } = props;
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement & HTMLFormElement>(null);
  // Without an initialFocusRef, focus the first control in the body or footer (a form's first
  // field, or a confirm dialog's Cancel), not the close button in the header.
  const autoFocusRef = useRef<HTMLElement | null>(null);
  useIsoLayoutEffect(() => {
    if (open && !initialFocusRef) autoFocusRef.current = contentRef.current ? (getFocusable(contentRef.current)[0] ?? null) : null;
  }, [open, initialFocusRef]);
  useFocusTrap(open, dialogRef, initialFocusRef ?? autoFocusRef);
  useScrollLock(open);
  // iX slideOutModal: the dialog stays for --theme-medium-time while it slides out, then goes,
  // showing what it showed when it closed.
  const { mounted, state } = usePresence(open, dialogRef, '--theme-medium-time');
  const exiting = state === 'exiting';
  const {
    title,
    description,
    children,
    footer,
    // iX default width (360). Forms usually want '600'.
    size = '360',
    closeOnBackdrop = true,
    onSubmit,
    role = 'dialog',
    centered = false,
    icon,
    iconColor,
    hideClose = false,
  } = useHeld(props, exiting);

  if (!mounted) return null;

  const width = SIZE_ALIAS[size];
  const color = iconColor ? (iconColor.startsWith('--') ? `var(${iconColor})` : iconColor) : undefined;
  const inner = (
    <>
      {children != null && children !== false && <div className={styles.content}>{children}</div>}
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </>
  );
  return (
    <Portal>
      <div
        className={cx(
          styles.backdrop,
          centered && styles.centered,
          width === 'full-screen' && styles.fullScreenBackdrop,
          exiting && styles.exiting,
        )}
        onMouseDown={(event) => {
          if (!exiting && closeOnBackdrop && event.target === event.currentTarget) onClose();
        }}
      >
        <div
          ref={dialogRef}
          // Closing: it can't be used while it slides out; the backdrop still covers the page, as in iX.
          inert={exiting || undefined}
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          tabIndex={-1}
          className={cx(styles.modal, styles[`size-${width}`], icon && styles.withIcon)}
          onKeyDown={(event) => {
            // An Escape a control inside already used (closing a group, a menu) isn't for the dialog.
            if (event.key === 'Escape' && !event.defaultPrevented) {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }
          }}
        >
          <header className={styles.header}>
            {icon && (
              <Icon
                name={icon}
                size="xl"
                className={styles.headerIcon}
                style={color ? ({ color } as CSSProperties) : undefined}
              />
            )}
            <div className={styles.titles}>
              <h2 id={titleId} className={cx(styles.title, 'typography-h5')}>
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className={styles.description}>
                  {description}
                </p>
              )}
            </div>
            {!hideClose && (
              <IconButton
                icon="close"
                label="Close dialog"
                variant="tertiary"
                iconColor="--si-sys-color-text-secondary"
                noTooltip
                className={styles.close}
                onClick={onClose}
              />
            )}
          </header>
          {onSubmit ? (
            <form
              ref={contentRef}
              className={styles.form}
              noValidate
              onSubmit={(event) => {
                // React bubbles a nested dialog's submit through the portal: answer our own form only.
                if (event.target !== event.currentTarget) return;
                event.preventDefault();
                event.stopPropagation();
                onSubmit();
              }}
            >
              {inner}
            </form>
          ) : (
            <div ref={contentRef} className={styles.form}>
              {inner}
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  /** Verb that says what happens: "Delete", "Acknowledge 3 alarms". */
  confirmLabel: string;
  cancelLabel?: string;
  /** Use 'danger-primary' for destructive actions. */
  confirmVariant?: ButtonVariant;
  loading?: boolean;
  /** An icon left of the title, e.g. `warning` (iX message dialogs show one). */
  icon?: IconName;
  /** Color of the icon: a token name or any CSS color. */
  iconColor?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks the user to confirm one action (an iX message modal, 360px wide). */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  loading,
  icon,
  iconColor,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      role="alertdialog"
      open={open}
      onClose={onCancel}
      title={title}
      size="360"
      icon={icon}
      iconColor={iconColor}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
