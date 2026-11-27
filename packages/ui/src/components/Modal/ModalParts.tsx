import { createContext, useContext, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, ReactNode, RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { getFocusable, useFocusTrap, useIsoLayoutEffect, useLatest, useScrollLock } from '../../utils/hooks';
import { useHeld, usePresence } from '../../utils/presence';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import { Spinner } from '../Spinner/Spinner';
import type { ModalSize } from './Modal';
import styles from './ModalParts.module.css';

/** Why a ModalShell is being dismissed (iX `dialogDismiss`). */
export type ModalDismissReason = 'escape' | 'backdrop' | 'close-button';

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

/** Marks the header close button, which never gets focus first. */
const CLOSE_ATTRIBUTE = 'data-ixa-modal-close';

interface ModalShellContextValue {
  dismiss: (reason: ModalDismissReason) => void;
  registerTitle: (id: string | null) => void;
  setHasIcon: (hasIcon: boolean) => void;
  hasIcon: boolean;
}

const ModalShellContext = createContext<ModalShellContextValue | null>(null);

/* ------------------------------------------------------------------------------------------ */
/* ModalShell                                                                                  */
/* ------------------------------------------------------------------------------------------ */

export interface ModalShellProps {
  open: boolean;
  /**
   * iX `dialogDismiss`: Escape, a backdrop click (with `closeOnBackdropClick`) or the header's close
   * button asks to close. Set `open` to false to close.
   */
  onClose: (reason: ModalDismissReason) => void;
  /** iX `size`: '360' (default) to '840' px, 'full-width' or 'full-screen'; sm/md/lg as in Modal. */
  size?: ModalSize | 'sm' | 'md' | 'lg';
  /** iX `centered`: center vertically. By default the dialog sits 40px from the top. */
  centered?: boolean;
  /** iX `closeOnBackdropClick` (default false). */
  closeOnBackdropClick?: boolean;
  /** iX `hideBackdrop`: no dimmed backdrop (the dialog is still modal). */
  hideBackdrop?: boolean;
  /** iX `disableAnimation`: no slide in or out. */
  disableAnimation?: boolean;
  /**
   * Called once the dialog has left the page after closing: after its slide-out (iX
   * --theme-medium-time), or right away without animation. `onClose` still comes first, at once.
   */
  onExited?: () => void;
  /** iX `beforeDismiss`: return false to keep the dialog open (Escape, backdrop, close button). */
  beforeDismiss?: (reason: ModalDismissReason) => boolean;
  /** Element to focus on open (default: the first control in the content or footer). */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Wrap the parts in a <form> and call this on submit. */
  onSubmit?: () => void;
  /** `alertdialog` for messages that need an answer. */
  role?: 'dialog' | 'alertdialog';
  /** Accessible name when there is no ModalHeader. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  /** ModalHeader, ModalContent and ModalFooter (or ModalLoading). */
  children?: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * The iX ix-modal dialog box, to compose from ModalHeader, ModalContent and ModalFooter (the iX
 * anatomy). Background-3, shadow-40, 16px padding, iX widths; it slides in 40px from the top or
 * drops in centered. Traps focus, closes on Escape and gives focus back on close. Use Modal for
 * the common title + body + footer case.
 */
export function ModalShell({
  open,
  onClose,
  size = '360',
  centered = false,
  closeOnBackdropClick = false,
  hideBackdrop = false,
  disableAnimation = false,
  onExited,
  beforeDismiss,
  initialFocusRef,
  onSubmit,
  role = 'dialog',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  children,
  id,
  className,
  style,
}: ModalShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const autoFocusRef = useRef<HTMLElement | null>(null);
  const [titleId, setTitleId] = useState<string | null>(null);
  const [hasIcon, setHasIcon] = useState(false);
  const pressedBackdrop = useRef(false);

  // Without an initialFocusRef, focus the first control in the content or footer (a form's first
  // field, or a message's Cancel), not the close button in the header.
  useIsoLayoutEffect(() => {
    if (!open || initialFocusRef) return;
    const dialog = dialogRef.current;
    autoFocusRef.current = dialog
      ? (getFocusable(dialog).find((el) => !el.hasAttribute(CLOSE_ATTRIBUTE)) ?? null)
      : null;
  }, [open, initialFocusRef]);
  useFocusTrap(open, dialogRef, initialFocusRef ?? autoFocusRef);
  useScrollLock(open);
  // iX slideOutModal: the dialog stays for --theme-medium-time while it slides out (0 with disableAnimation).
  const { mounted, state } = usePresence(open, dialogRef, disableAnimation ? 0 : '--theme-medium-time', onExited);
  const exiting = state === 'exiting';
  // While it slides out, it shows the parts it had when it closed.
  const shownChildren = useHeld(children, exiting);

  const latest = useLatest({ onClose, beforeDismiss });
  const context = useMemo<ModalShellContextValue>(
    () => ({
      dismiss: (reason) => {
        if (latest.current.beforeDismiss && latest.current.beforeDismiss(reason) === false) return;
        latest.current.onClose(reason);
      },
      registerTitle: setTitleId,
      setHasIcon,
      hasIcon,
    }),
    [latest, hasIcon],
  );

  if (!mounted) return null;

  const width = SIZE_ALIAS[size];
  return (
    <Portal>
      <div
        className={cx(
          styles.backdrop,
          centered && styles.centered,
          hideBackdrop && styles.noBackdrop,
          width === 'full-screen' && styles.fullScreenBackdrop,
          disableAnimation && styles.noAnimation,
          exiting && styles.exiting,
        )}
        onMouseDown={(event) => {
          pressedBackdrop.current = !exiting && event.target === event.currentTarget;
        }}
        onClick={(event) => {
          // iX: both the press and the release must land outside the dialog.
          if (closeOnBackdropClick && pressedBackdrop.current && event.target === event.currentTarget) {
            context.dismiss('backdrop');
          }
          pressedBackdrop.current = false;
        }}
      >
        <div
          ref={dialogRef}
          // Closing: it can't be used while it slides out; the backdrop still covers the page, as in iX.
          inert={exiting || undefined}
          id={id}
          role={role}
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : (ariaLabelledBy ?? titleId ?? undefined)}
          aria-describedby={ariaDescribedBy}
          tabIndex={-1}
          className={cx(styles.modal, styles[`size-${width}`], className)}
          style={style}
          onKeyDown={(event) => {
            // An Escape a control inside already used (closing a group, a menu) isn't for the dialog.
            if (event.key === 'Escape' && !event.defaultPrevented) {
              event.preventDefault();
              event.stopPropagation();
              context.dismiss('escape');
            }
          }}
        >
          <ModalShellContext.Provider value={context}>
            {onSubmit ? (
              <form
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
                {shownChildren}
              </form>
            ) : (
              shownChildren
            )}
          </ModalShellContext.Provider>
        </div>
      </div>
    </Portal>
  );
}

/** Dismisses the ModalShell this is rendered in (iX `dismissModal`), e.g. from a Cancel button. */
export function useModalShell(): { dismiss: () => void } | null {
  const context = useContext(ModalShellContext);
  return useMemo(() => (context ? { dismiss: () => context.dismiss('close-button') } : null), [context]);
}

/* ------------------------------------------------------------------------------------------ */
/* Parts                                                                                       */
/* ------------------------------------------------------------------------------------------ */

export interface ModalHeaderProps {
  /** The title (iX default slot), an h5. */
  children?: ReactNode;
  /** iX `icon`: a 32px icon before the title; the content and footer indent to match. */
  icon?: IconName;
  /** iX `iconColor`: a token name (`--si-sys-color-text-warning`) or any CSS color. */
  iconColor?: string;
  /** iX `ariaLabelIcon`: makes the icon meaningful to screen readers (decorative without). */
  iconLabel?: string;
  /** iX `hideClose`. */
  hideClose?: boolean;
  /** iX `ariaLabelCloseIconButton` (default "Close modal"). */
  closeLabel?: string;
  /** iX `closeClick`: call `event.preventDefault()` to keep the dialog open. */
  onCloseClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

/**
 * iX ix-modal-header: optional 32px icon, h5 title and a close button (tertiary, secondary icon).
 * Inside a ModalShell the close button dismisses it and the title names the dialog.
 */
export function ModalHeader({
  children,
  icon,
  iconColor,
  iconLabel,
  hideClose = false,
  closeLabel = 'Close modal',
  onCloseClick,
  className,
}: ModalHeaderProps) {
  const context = useContext(ModalShellContext);
  const titleId = useId();
  const registerTitle = context?.registerTitle;
  const setHasIcon = context?.setHasIcon;
  useIsoLayoutEffect(() => {
    if (!registerTitle) return;
    registerTitle(titleId);
    return () => registerTitle(null);
  }, [registerTitle, titleId]);
  useIsoLayoutEffect(() => {
    if (!setHasIcon) return;
    setHasIcon(!!icon);
    return () => setHasIcon(false);
  }, [setHasIcon, icon]);
  const color = iconColor ? (iconColor.startsWith('--') ? `var(${iconColor})` : iconColor) : undefined;
  return (
    <header className={cx(styles.header, className)}>
      {icon && (
        <Icon name={icon} size="xl" label={iconLabel} className={styles.headerIcon} style={color ? { color } : undefined} />
      )}
      <div className={styles.modalTitle}>
        <h2 id={titleId} className={cx(styles.title, 'typography-h5')}>
          {children}
        </h2>
      </div>
      {!hideClose && (
        <IconButton
          icon="close"
          label={closeLabel}
          variant="tertiary"
          iconColor="--si-sys-color-text-secondary"
          noTooltip
          className={styles.close}
          data-ixa-modal-close=""
          onClick={(event) => {
            onCloseClick?.(event);
            if (!event.defaultPrevented) context?.dismiss('close-button');
          }}
        />
      )}
    </header>
  );
}

export interface ModalContentProps {
  children?: ReactNode;
  id?: string;
  className?: string;
}

/** iX ix-modal-content: the scrolling body, paragraph type, 8px side and bottom padding. */
export function ModalContent({ children, id, className }: ModalContentProps) {
  const context = useContext(ModalShellContext);
  return (
    <div id={id} className={cx(styles.content, context?.hasIcon && styles.withIcon, className)}>
      {children}
    </div>
  );
}

export interface ModalFooterProps {
  /** Buttons, right-aligned. Primary action last. */
  children?: ReactNode;
  className?: string;
}

/** iX ix-modal-footer: buttons at the end, 8px apart, pushed to the bottom of the dialog. */
export function ModalFooter({ children, className }: ModalFooterProps) {
  const context = useContext(ModalShellContext);
  return <footer className={cx(styles.footer, context?.hasIcon && styles.withIcon, className)}>{children}</footer>;
}

export interface ModalLoadingProps {
  /** The text next to the spinner (iX default slot). */
  children?: ReactNode;
  className?: string;
}

/** iX ix-modal-loading: a primary spinner and one line of text, announced to screen readers. */
export function ModalLoading({ children, className }: ModalLoadingProps) {
  return (
    <div className={cx(styles.loading, className)} role="status" aria-live="polite">
      <Spinner size="lg" variant="primary" />
      <span className={styles.loadingText}>{children}</span>
    </div>
  );
}

export interface LoadingModalProps {
  open: boolean;
  /** What is happening: "Exporting 1,240 events". */
  message: ReactNode;
  /** iX `centered`. */
  centered?: boolean;
  /** Accessible name; defaults to the message when it is text. */
  'aria-label'?: string;
  /** Called once the dialog has slid out and left the page after closing. */
  onExited?: () => void;
}

/**
 * A small modal with a spinner and a line of text that the user can't dismiss (the dialog
 * iX showModalLoading opens). Close it by setting `open` to false when the work is done.
 */
export function LoadingModal({ open, message, centered, 'aria-label': ariaLabel, onExited }: LoadingModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={() => {}}
      onExited={onExited}
      beforeDismiss={() => false}
      size="360"
      centered={centered}
      aria-label={ariaLabel ?? (typeof message === 'string' ? message : 'Loading')}
    >
      <ModalLoading>{message}</ModalLoading>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Imperative helpers (iX utils/modal)                                                         */
/* ------------------------------------------------------------------------------------------ */

/** Renders a tree in its own React root at the end of the page; returns how to update and remove it. */
function mountDetached(node: ReactNode): { render: (next: ReactNode) => void; unmount: () => void } {
  const container = document.createElement('div');
  container.setAttribute('data-ixa-detached', '');
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(node);
  let removed = false;
  return {
    render: (next) => {
      if (!removed) root.render(next);
    },
    unmount: () => {
      if (removed) return;
      removed = true;
      root.unmount();
      container.remove();
    },
  };
}

export interface ModalLoadingHandle {
  /** Changes the text. */
  update: (message: string) => void;
  /**
   * Closes the dialog. With a final text, shows it for `timeout` ms first (default 250, as iX);
   * without one, closes at once.
   */
  finish: (message?: string, timeout?: number) => void;
}

/**
 * iX showModalLoading: opens a LoadingModal outside the React tree and returns a handle to update
 * its text and close it. Prefer `<LoadingModal>` inside components.
 */
export function showModalLoading(message: string, options: { centered?: boolean } = {}): ModalLoadingHandle {
  let text = message;
  let finished = false;
  // Unmount on the next tick after the slide-out, as iX removes the view once it has animated out.
  const unmountLater = () => window.setTimeout(() => mounted.unmount());
  const view = (open: boolean) => (
    <LoadingModal open={open} message={text} centered={options.centered} onExited={unmountLater} />
  );
  const mounted = mountDetached(view(true));
  return {
    update: (next) => {
      if (finished) return;
      text = next;
      mounted.render(view(true));
    },
    finish: (next, timeout = 250) => {
      if (finished) return;
      finished = true;
      let wait = timeout;
      if (next !== undefined) {
        text = next;
        mounted.render(view(true));
      } else {
        wait = 0;
      }
      // iX: closeModal after the timeout, then removeView once the slide-out is over.
      window.setTimeout(() => mounted.render(view(false)), wait);
    },
  };
}

/** One button of a message dialog (iX MessageAction). */
export interface MessageAction {
  id: string;
  text: string;
  /** `okay` is the primary button and closes; `cancel` is secondary and dismisses. */
  type: 'okay' | 'cancel';
  payload?: unknown;
}

export interface MessageConfig {
  /** The title (iX `messageTitle`). */
  messageTitle: ReactNode;
  /** The text (iX `message`). */
  message: ReactNode;
  /** Buttons in order; put the primary (okay) last. */
  actions: MessageAction[];
  icon?: IconName;
  iconColor?: string;
  iconLabel?: string;
  hideClose?: boolean;
  closeLabel?: string;
  /** Default '360', as iX. */
  size?: ModalSize;
  centered?: boolean;
  closeOnBackdropClick?: boolean;
}

/**
 * How a message dialog ended: `close` from an okay button, `dismiss` from a cancel button, Escape
 * or the close button (iX `dialogClose` / `dialogDismiss`).
 */
export interface MessageResult {
  type: 'close' | 'dismiss';
  /** The button that was pressed; empty for Escape and the close button. */
  actionId?: string;
  payload?: unknown;
}

export interface MessageModalProps extends MessageConfig {
  open: boolean;
  /** Called once with the answer. */
  onResult: (result: MessageResult) => void;
  /** Called once the dialog has slid out and left the page after closing. */
  onExited?: () => void;
}

/** The dialog showMessage opens: header with a status icon, the message and the buttons. */
export function MessageModal({
  open,
  onResult,
  onExited,
  messageTitle,
  message,
  actions,
  icon,
  iconColor,
  iconLabel,
  hideClose,
  closeLabel,
  size = '360',
  centered,
  closeOnBackdropClick,
}: MessageModalProps) {
  const messageId = useId();
  return (
    <ModalShell
      open={open}
      onClose={() => onResult({ type: 'dismiss' })}
      onExited={onExited}
      size={size}
      centered={centered}
      closeOnBackdropClick={closeOnBackdropClick}
      role="alertdialog"
      aria-describedby={messageId}
    >
      <ModalHeader icon={icon} iconColor={iconColor} iconLabel={iconLabel} hideClose={hideClose} closeLabel={closeLabel}>
        {messageTitle}
      </ModalHeader>
      <ModalContent id={messageId}>{message}</ModalContent>
      <ModalFooter>
        {actions.map((action) => (
          <Button
            key={action.id}
            variant={action.type === 'okay' ? 'primary' : 'secondary'}
            onClick={() =>
              onResult({ type: action.type === 'okay' ? 'close' : 'dismiss', actionId: action.id, payload: action.payload })
            }
          >
            {action.text}
          </Button>
        ))}
      </ModalFooter>
    </ModalShell>
  );
}

function openMessage(config: MessageConfig): Promise<MessageResult> {
  return new Promise((resolve) => {
    let settled = false;
    const mounted = mountDetached(null);
    const onResult = (result: MessageResult) => {
      if (settled) return;
      settled = true;
      // Close (focus goes back at once), let the dialog slide out, then unmount on the next tick.
      const unmountLater = () => window.setTimeout(() => mounted.unmount());
      mounted.render(<MessageModal {...config} open={false} onResult={() => {}} onExited={unmountLater} />);
      resolve(result);
    };
    mounted.render(<MessageModal {...config} open onResult={onResult} />);
  });
}

type MessageVariant = (
  title: ReactNode,
  message: ReactNode,
  textOkay: string,
  textCancel?: string,
  payloadOkay?: unknown,
  payloadCancel?: unknown,
) => Promise<MessageResult>;

function variant(icon: IconName, iconColor: string): MessageVariant {
  return (title, message, textOkay, textCancel, payloadOkay, payloadCancel) =>
    openMessage({
      messageTitle: title,
      message,
      icon,
      iconColor,
      actions: [
        ...(textCancel !== undefined
          ? [{ id: 'cancel', text: textCancel, type: 'cancel' as const, payload: payloadCancel }]
          : []),
        { id: 'okay', text: textOkay, type: 'okay' as const, payload: payloadOkay },
      ],
    });
}

/**
 * iX showMessage: opens a message dialog outside the React tree and resolves with the answer.
 * The variants add iX's status icon and color, with an okay button and an optional cancel button:
 * `await showMessage.warning('Stop line 3?', 'Running orders will pause.', 'Stop line', 'Cancel')`.
 */
export const showMessage = Object.assign(openMessage, {
  /** Alarm icon, danger color. */
  danger: variant('alarm', '--si-sys-color-border-danger'),
  /** Warning icon, warning color. */
  warning: variant('warning', '--si-sys-color-border-warning'),
  /** Warning-rhomb icon, caution color. */
  caution: variant('warning-rhomb', '--si-sys-color-border-caution'),
  /** Info icon, information color. */
  information: variant('info', '--si-sys-color-border-information'),
  /** Warning-octagon icon, critical color. */
  critical: variant('warning-octagon', '--si-sys-color-border-critical'),
  /** Success icon, success color. */
  success: variant('success', '--si-sys-color-border-success'),
  /** Error icon, danger color. */
  error: variant('error', '--si-sys-color-border-danger'),
  /** Question icon, secondary text color. */
  question: variant('question', '--si-sys-color-text-secondary'),
});

