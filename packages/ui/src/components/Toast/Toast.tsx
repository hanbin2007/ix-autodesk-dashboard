import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { FOCUS_ALLOW_ATTRIBUTE } from '../../utils/hooks';
import { readTime } from '../../utils/presence';
import { Button } from '../Button/Button';
import { Icon, statusIcon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Toast.module.css';

/** `base` is iX's neutral toast: no status strip, an info icon in the text color. */
export type ToastType = 'base' | 'information' | 'success' | 'warning' | 'caution' | 'danger' | 'critical' | 'error';

export interface ToastOptions {
  /** One to three keywords: "Saved", "Upload failed". */
  title: string;
  /** One or two short sentences. */
  message?: string;
  type?: ToastType;
  /** ms before it closes on its own (default 5000, iX). `0` keeps it until the user closes it. */
  duration?: number;
  /** e.g. { label: 'Undo', onClick } */
  action?: { label: string; onClick: () => void };
  /** Replaces the status icon. */
  icon?: IconName;
  /** Hides the icon. */
  hideIcon?: boolean;
}

interface ToastEntry extends Required<Pick<ToastOptions, 'title' | 'type' | 'duration'>> {
  id: number;
  message?: string;
  action?: ToastOptions['action'];
  icon?: IconName;
  hideIcon?: boolean;
}

interface ToastContextValue {
  /** Shows a toast and returns its id. */
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Lines kept in each hidden live region. */
const ANNOUNCEMENTS_KEPT = 5;

export interface ToastProviderProps {
  children: ReactNode;
  position?: 'bottom-right' | 'top-right';
  /** At most this many toasts at once; the oldest goes first. */
  limit?: number;
}

/** Holds the toast stack (iX ix-toast-container). Show toasts from anywhere below it with `useToast().show(...)`. */
export function ToastProvider({ children, position = 'bottom-right', limit = 4 }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  // Screen readers hear each toast once, from one of two live regions that always exist.
  const [announcements, setAnnouncements] = useState<Array<{ text: string; urgent: boolean; id: number }>>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      const entry: ToastEntry = {
        id,
        title: options.title,
        message: options.message,
        type: options.type ?? 'information',
        duration: options.duration ?? 5000,
        action: options.action,
        icon: options.icon,
        hideIcon: options.hideIcon,
      };
      setToasts((list) => [...list, entry].slice(-limit));
      // Each toast adds its own line, so several toasts in one batch, or the same text twice, are
      // all announced. Only the last few lines are kept; removals aren't announced.
      setAnnouncements((list) =>
        [
          ...list,
          {
            text: [entry.title, entry.message].filter(Boolean).join('. '),
            urgent: entry.type === 'danger' || entry.type === 'critical' || entry.type === 'error',
            id,
          },
        ].slice(-ANNOUNCEMENTS_KEPT),
      );
      return id;
    },
    [limit],
  );
  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Portal>
        <div className="ixa-visually-hidden" aria-live="polite" aria-relevant="additions">
          {announcements
            .filter((a) => !a.urgent)
            .map((a) => (
              <p key={a.id}>{a.text}</p>
            ))}
        </div>
        <div className="ixa-visually-hidden" aria-live="assertive" aria-relevant="additions">
          {announcements
            .filter((a) => a.urgent)
            .map((a) => (
              <p key={a.id}>{a.text}</p>
            ))}
        </div>
        <section
          aria-label="Notifications"
          className={cx(styles.container, styles[position])}
          {...{ [FOCUS_ALLOW_ATTRIBUTE]: '' }}
        >
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onClose={dismiss} />
          ))}
        </section>
      </Portal>
    </ToastContext.Provider>
  );
}

const typeIcon: Record<ToastType, IconName> = { ...statusIcon, base: 'info' };

function ToastItem({ toast, onClose }: { toast: ToastEntry; onClose: (id: number) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [closing, setClosing] = useState(false);
  const paused = hovered || focused;
  const remaining = useRef(toast.duration);
  const startedAt = useRef(0);
  const toastRef = useRef<HTMLDivElement | null>(null);
  const { id } = toast;

  // Auto-close: the timer and the progress bar both pause while the pointer or focus is on the toast.
  useEffect(() => {
    if (toast.duration === 0 || paused || closing) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(() => setClosing(true), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, closing, toast.duration]);

  // iX close(): fade out (toast-fade-out), then remove on its animationend. As in iX, a timeout of
  // the fade's duration + 50 ms covers a missing animationend (no stylesheet in tests).
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => onClose(id), readTime(toastRef.current, '--ix-toast--animation-duration') + 50);
    return () => window.clearTimeout(timer);
  }, [closing, id, onClose]);

  return (
    // Announced once by the provider's live regions, so the toast itself isn't a live region.
    <div
      ref={toastRef}
      role="group"
      aria-label={toast.title}
      className={cx(styles.toast, styles[toast.type], closing && styles.closing)}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget) onClose(id);
      }}
    >
      <div className={styles.body}>
        {!toast.hideIcon && (
          <div className={styles.iconBox} aria-hidden="true">
            <Icon name={toast.icon ?? typeIcon[toast.type]} size="lg" className={cx(!toast.icon && styles.statusIcon)} />
          </div>
        )}
        <div className={styles.content}>
          <p className={cx(styles.title, 'typography-h5')}>{toast.title}</p>
          {toast.message && <p className={styles.message}>{toast.message}</p>}
          {toast.action && (
            <div className={styles.action}>
              <Button
                variant="secondary"
                onClick={() => {
                  toast.action?.onClick();
                  onClose(id);
                }}
              >
                {toast.action.label}
              </Button>
            </div>
          )}
        </div>
        <div className={styles.close}>
          <IconButton
            icon="close"
            label="Close notification"
            variant="tertiary"
            iconColor="--si-sys-color-text-secondary"
            noTooltip
            onClick={() => onClose(id)}
          />
        </div>
      </div>
      {toast.duration > 0 && (
        <div
          className={styles.progress}
          style={
            {
              animationDuration: `${toast.duration}ms`,
              animationPlayState: paused || closing ? 'paused' : 'running',
            } as CSSProperties
          }
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider> (or <UIProvider>).');
  return context;
}
