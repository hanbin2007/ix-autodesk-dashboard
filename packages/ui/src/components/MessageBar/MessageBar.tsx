import { useEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useLatest } from '../../utils/hooks';
import { readTime } from '../../utils/presence';
import { Icon, statusIcon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './MessageBar.module.css';

export type MessageType =
  | 'information'
  | 'success'
  | 'warning'
  | 'caution'
  | 'danger'
  | 'critical'
  | 'error'
  | 'neutral'
  | 'accent';

export interface MessageBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  type?: MessageType;
  title?: ReactNode;
  children: ReactNode;
  /** A button for the next step. */
  action?: ReactNode;
  /** Shows a close button. Omit for messages that must stay (iX `persistent`). */
  onClose?: () => void;
}

/** iX message bar icons: danger uses the alarm icon, neutral and accent the notification bell. */
const typeIcon: Record<MessageType, IconName> = { ...statusIcon, neutral: 'notification', accent: 'notification' };

/**
 * A persistent message across a page or section (system status, a failed sync), as iX's
 * ix-message-bar: a 2px border in the status color, no fill. For short-lived feedback use a toast.
 * Severity: caution < warning < danger < critical.
 */
export function MessageBar({ type = 'information', title, children, action, onClose, className, ...rest }: MessageBarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const urgent = type === 'danger' || type === 'critical' || type === 'error';
  // iX closeAlert: fade out (the .closing animation), then close. No fade time (reduced motion,
  // tests) closes at once.
  const [closing, setClosing] = useState(false);
  const onCloseRef = useLatest(onClose);
  const close = () => {
    if (!onClose || closing) return;
    if (readTime(barRef.current, '--theme-medium-time') <= 0) onClose();
    else setClosing(true);
  };
  const finish = () => {
    if (!closing) return;
    setClosing(false);
    // If the parent keeps the bar, it shows again.
    onCloseRef.current?.();
  };
  // In case animationend doesn't come (a parent hides the bar meanwhile, for one).
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => {
      setClosing(false);
      onCloseRef.current?.();
    }, readTime(barRef.current, '--theme-medium-time') + 50);
    return () => window.clearTimeout(timer);
  }, [closing, onCloseRef]);

  return (
    <div
      ref={barRef}
      role={urgent ? 'alert' : 'status'}
      className={cx(styles.bar, styles[type], closing && styles.closing, className)}
      {...rest}
      onAnimationEnd={(event) => {
        rest.onAnimationEnd?.(event);
        if (event.target === event.currentTarget) finish();
      }}
    >
      <Icon name={typeIcon[type]} size="md" className={styles.icon} />
      <div className={styles.content}>
        {title && <p className={styles.title}>{title}</p>}
        <div>{children}</div>
      </div>
      {action && <div className={styles.action}>{action}</div>}
      {onClose && (
        <IconButton
          icon="close"
          label="Close message"
          variant="tertiary"
          iconColor="--si-sys-color-text-secondary"
          noTooltip
          className={styles.close}
          onClick={close}
        />
      )}
    </div>
  );
}
