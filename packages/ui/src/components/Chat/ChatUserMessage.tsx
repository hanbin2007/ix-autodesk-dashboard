import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { hasContent } from './hasContent';
import styles from './ChatUserMessage.module.css';

export interface ChatUserMessageProps extends HTMLAttributes<HTMLDivElement> {
  /** iX `message`: the text in the bubble. Line breaks are kept. */
  message?: string;
  /** More bubble content after `message` (iX default slot). */
  children?: ReactNode;
  /**
   * iX `actions` slot: subtle-tertiary IconButtons (copy, edit) in a row below the bubble. They
   * appear while the message is hovered or has focus; the message itself becomes focusable.
   */
  actions?: ReactNode;
  /** iX `attachments` slot: ChatAttachment elements (with `hideRemoveButton`) above the bubble. */
  attachments?: ReactNode;
  /** Read out before the text so screen reader users know who wrote it. Not shown. */
  authorLabel?: string;
  ref?: Ref<HTMLDivElement>;
}

/** A prompt the user sent (iX chat user message): a right-aligned bubble. Put it in a Chat. */
export function ChatUserMessage({
  message,
  children,
  actions,
  attachments,
  authorLabel = 'You',
  className,
  ref,
  ...rest
}: ChatUserMessageProps) {
  const withActions = hasContent(actions);
  return (
    <div
      ref={ref}
      className={cx(styles.userMessage, withActions && styles.hasActions, className)}
      tabIndex={withActions ? 0 : undefined}
      {...rest}
    >
      {hasContent(attachments) && <div className={styles.attachments}>{attachments}</div>}
      <div className={styles.message}>
        <div className={styles.messageText}>
          {authorLabel && <span className="ixa-visually-hidden">{`${authorLabel}: `}</span>}
          {message}
          {children}
        </div>
      </div>
      <div className={styles.actions} aria-hidden={withActions ? undefined : true}>
        {withActions && actions}
      </div>
    </div>
  );
}
