import { Children, createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import type { HTMLAttributes, ReactNode, Ref, UIEvent } from 'react';
import { cx } from '../../utils/cx';
import styles from './Chat.module.css';

interface ChatContextValue {
  /** Scrolls to the newest message and follows new content again. */
  scrollToBottom: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

/** The Chat a component sits in, if any. ChatInput uses it to jump to the newest message on submit. */
export function useChat(): ChatContextValue | null {
  return useContext(ChatContext);
}

/** Distance from the bottom, in px, that still counts as "at the newest message". */
const FOLLOW_THRESHOLD = 32;

export interface ChatProps extends HTMLAttributes<HTMLDivElement> {
  /** The conversation, oldest first: ChatUserMessage and ChatAiMessage elements (iX default slot). */
  children?: ReactNode;
  /** iX `prompt` slot: the ChatInput, shown centered below the messages. */
  prompt?: ReactNode;
  /**
   * Shown in the message area while there are no messages, centered in the free space. Usually an
   * EmptyState that says what the assistant can help with. Not in iX.
   */
  emptyState?: ReactNode;
  /**
   * Follows new content (default true): while the view is at the newest message, it stays there as
   * messages arrive or stream in. Scrolling up stops following until the user scrolls back down or
   * submits a prompt in the ChatInput.
   */
  autoScroll?: boolean;
  /** Accessible name of the message list (a live log region that can be scrolled with the keyboard). */
  messagesLabel?: string;
  ref?: Ref<HTMLDivElement>;
}

/**
 * A conversation with an AI assistant (iX chat): messages in a scrolling column, at most 720 px
 * wide, and the prompt below them. Fill a container with a fixed height; the messages scroll.
 */
export function Chat({
  children,
  prompt,
  emptyState,
  autoScroll = true,
  messagesLabel = 'Conversation',
  className,
  ref,
  ...rest
}: ChatProps) {
  const messagesRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);

  const scrollToEnd = useCallback(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    const el = messagesRef.current;
    if (!el || !autoScroll) return;
    const follow = () => {
      if (followRef.current) scrollToEnd();
    };
    follow();
    // New messages, streamed text and a growing prompt all change the content or the box size.
    const mutations = new MutationObserver(follow);
    mutations.observe(el, { childList: true, subtree: true, characterData: true });
    const resize = new ResizeObserver(follow);
    resize.observe(el);
    return () => {
      mutations.disconnect();
      resize.disconnect();
    };
  }, [autoScroll, scrollToEnd]);

  const onMessagesScroll = (event: UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_THRESHOLD;
  };

  const context = useMemo<ChatContextValue>(
    () => ({
      scrollToBottom: () => {
        followRef.current = true;
        scrollToEnd();
      },
    }),
    [scrollToEnd],
  );

  const isEmpty = Children.toArray(children).length === 0;
  const hasPrompt = prompt != null && prompt !== false;

  return (
    <ChatContext value={context}>
      <div ref={ref} className={cx(styles.chat, className)} {...rest}>
        <div
          ref={messagesRef}
          className={styles.messages}
          role="log"
          aria-label={messagesLabel}
          tabIndex={0}
          onScroll={onMessagesScroll}
        >
          {isEmpty ? emptyState != null && <div className={styles.emptyState}>{emptyState}</div> : children}
        </div>
        {hasPrompt && <div className={styles.prompt}>{prompt}</div>}
      </div>
    </ChatContext>
  );
}
