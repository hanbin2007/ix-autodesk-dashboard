import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { Spinner } from '../Spinner/Spinner';
import styles from './ChatAiMessage.module.css';
import { hasContent } from './hasContent';

/**
 * - `default`: the answer is complete; actions and sources show.
 * - `loading`: waiting for the first words; shows a spinner and `loadingLabel`.
 * - `streaming`: words are arriving; a blinking caret ends the text, actions wait until done.
 */
export type ChatAiMessageStatus = 'default' | 'loading' | 'streaming';

export interface ChatAiMessageProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * The answer (iX default slot), in paragraph type. A string becomes one paragraph that keeps its
   * line breaks; pass elements (p, ul, h4) for richer answers. Headings take bold paragraph type.
   */
  children?: ReactNode;
  /**
   * iX `actions` slot: subtle-tertiary IconButtons below the answer, such as copy, retry
   * (regenerate) and feedback (thumb-up and thumb-down as `pressed` toggles).
   */
  actions?: ReactNode;
  /** iX `sources` slot: where the answer comes from, next to the actions (a Button or Chips). */
  sources?: ReactNode;
  /** Waiting and streaming states. Not in iX, which leaves them to the app. */
  status?: ChatAiMessageStatus;
  /** Shown and read out while `status` is `loading`. */
  loadingLabel?: string;
  /** Read out before the answer so screen reader users know who wrote it. Not shown. */
  authorLabel?: string;
  ref?: Ref<HTMLDivElement>;
}

/** An answer from the AI assistant (iX chat AI message): full-width text without a bubble. Put it in a Chat. */
export function ChatAiMessage({
  children,
  actions,
  sources,
  status = 'default',
  loadingLabel = 'Generating answer',
  authorLabel = 'Assistant',
  className,
  ref,
  ...rest
}: ChatAiMessageProps) {
  const withActions = hasContent(actions);
  const withSources = hasContent(sources);
  const showMeta = status === 'default' && (withActions || withSources);
  const isText = typeof children === 'string' || typeof children === 'number';
  let content: ReactNode = isText ? <p className={styles.text}>{children}</p> : children;
  // Streaming starts before the first word: give the caret a line to sit on.
  if (status === 'streaming' && !hasContent(children)) content = <p className={styles.text} />;

  return (
    <div
      ref={ref}
      className={cx(styles.aiMessage, className)}
      // While streaming, screen readers wait and read the finished answer once.
      aria-busy={status === 'streaming' || undefined}
      {...rest}
    >
      <div className={cx(styles.message, status === 'streaming' && styles.streaming)}>
        {authorLabel && <span className="ixa-visually-hidden">{`${authorLabel}: `}</span>}
        {content}
        {status === 'loading' && (
          <span className={styles.loading} role="status">
            <Spinner size="sm" variant="primary" />
            <span>{loadingLabel}</span>
          </span>
        )}
      </div>
      {showMeta && (
        <div className={styles.meta}>
          {withActions && <div className={styles.actions}>{actions}</div>}
          {withSources && <div className={styles.sources}>{sources}</div>}
        </div>
      )}
    </div>
  );
}
