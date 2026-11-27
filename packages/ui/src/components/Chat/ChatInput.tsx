import { useCallback, useId, useMemo, useRef } from 'react';
import type {
  ChangeEvent,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  Ref,
  TextareaHTMLAttributes,
} from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs, useControllableState, useIsoLayoutEffect } from '../../utils/hooks';
import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import { useChat } from './Chat';
import styles from './ChatInput.module.css';
import { hasContent } from './hasContent';

/** `processing`: an answer is being generated. Enter no longer submits and the send button becomes a stop button. */
export type ChatInputState = 'input' | 'processing';

export interface ChatInputProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'defaultValue' | 'rows' | 'children'> {
  /** The prompt text (controlled). */
  value?: string;
  /** The starting prompt text (uncontrolled). An uncontrolled input clears itself after a submit. */
  defaultValue?: string;
  /** iX `valueChange`: the text changed. */
  onValueChange?: (value: string) => void;
  /** iX `promptSubmit`: the user sent the prompt with Enter or the send button. Only non-blank prompts are sent. */
  onPromptSubmit?: (value: string) => void;
  /** iX `ixChange`: the input lost focus (or the prompt was sent) and the text changed since it got focus. */
  onCommit?: (value: string) => void;
  /**
   * Called by the stop button while `state` is `processing`. Without it the stop button is shown
   * disabled, as in iX.
   */
  onStop?: () => void;
  /** iX `state`. */
  state?: ChatInputState;
  /** Accessible name of the textarea (iX `textareaLabel`). An `aria-label` or `aria-labelledby` wins over it. */
  textareaLabel?: string;
  /**
   * Shows a note below the text once the length nears this limit, and stops input at it. Falls back
   * to `maxLength`.
   */
  characterLimit?: number;
  /** Share of the limit (0 to 1) at which the "nearing the limit" note appears. */
  characterLimitWarningThreshold?: number;
  /** Note at the limit. `{current}` and `{limit}` are replaced by the numbers. */
  i18nCharacterLimitReached?: string;
  /** Note near the limit. `{current}` and `{limit}` are replaced by the numbers. */
  i18nCharacterLimitWarning?: string;
  /** Visible text rows when empty. */
  minRows?: number;
  /** The textarea grows with its text up to this many rows, then scrolls. */
  maxRows?: number;
  /** Enter adds a line break instead of sending (Ctrl or Cmd with Enter doesn't send either). */
  insertLineBreakOnEnter?: boolean;
  /** Centered note below the input. Pass null to hide it. */
  disclaimer?: ReactNode;
  /** iX `follow-up` slot: suggested prompts (secondary Buttons) and a refresh IconButton above the input. */
  followUp?: ReactNode;
  /** iX `attachments` slot: ChatAttachment elements above the text, in one row that scrolls sideways. */
  attachments?: ReactNode;
  /** iX `start` slot: actions at the left of the action row. */
  start?: ReactNode;
  /** iX `end` slot: actions at the right, before the send button. */
  end?: ReactNode;
  /**
   * Adds an attach button at the start of the action row that opens the file picker and passes the
   * chosen files here. Show them as ChatAttachment elements in `attachments`. Not in iX.
   */
  onAttach?: (files: File[]) => void;
  /** File types the picker offers, as in `<input type="file" accept>`. */
  accept?: string;
  /** Let the picker choose several files. */
  multipleFiles?: boolean;
  /** Accessible name and tooltip of the attach button. */
  attachLabel?: string;
  /** Accessible name and tooltip of the send button. */
  submitLabel?: string;
  /** Accessible name and tooltip of the stop button. */
  stopLabel?: string;
  /** Goes to the textarea, like the other textarea attributes; `className` and `style` go to the outer element. */
  ref?: Ref<HTMLTextAreaElement>;
}

function format(template: string, current: number, limit: number) {
  return template.split('{current}').join(String(current)).split('{limit}').join(String(limit));
}

/**
 * The prompt field of a chat (iX chat input): a textarea that grows with its text, attachments,
 * actions and a send button. Enter sends, Shift+Enter adds a line break. Put it in Chat's `prompt`.
 */
export function ChatInput({
  value,
  defaultValue = '',
  onValueChange,
  onPromptSubmit,
  onCommit,
  onStop,
  state = 'input',
  placeholder = 'Enter a command, question or topic…',
  textareaLabel = 'Chat input',
  disabled = false,
  readOnly = false,
  maxLength,
  characterLimit,
  characterLimitWarningThreshold = 0.9,
  i18nCharacterLimitReached = 'Character limit reached ({current} / {limit} characters)',
  i18nCharacterLimitWarning = "You're nearing the limit ({current} / {limit} characters)",
  minRows = 1,
  maxRows = 6,
  insertLineBreakOnEnter = false,
  disclaimer = 'This content is AI-generated. Always verify the information for accuracy.',
  followUp,
  attachments,
  start,
  end,
  onAttach,
  accept,
  multipleFiles = true,
  attachLabel = 'Attach files',
  submitLabel = 'Submit prompt',
  stopLabel = 'Stop processing',
  className,
  style,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  ref,
  ...rest
}: ChatInputProps) {
  const [current, setCurrent] = useControllableState(value, defaultValue, onValueChange);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef<HTMLDivElement>(null);
  const initialRef = useRef(current);
  const textareaRefs = useMemo(() => mergeRefs(textareaRef, ref), [ref]);
  const chat = useChat();
  const limitId = `${useId()}-limit`;
  const processing = state === 'processing';

  // iX: the textarea is minRows tall when empty and grows with its text up to maxRows, then scrolls.
  const fitHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const computed = getComputedStyle(textarea);
    const lineHeight = Number.parseFloat(computed.lineHeight) || 24;
    const rowsMin = Math.max(minRows, 1);
    const rowsMax = Math.max(maxRows, rowsMin);
    const border =
      textarea.offsetHeight - textarea.clientHeight ||
      (Number.parseFloat(computed.borderTopWidth) || 0) + (Number.parseFloat(computed.borderBottomWidth) || 0);
    const minHeight = lineHeight * rowsMin + border;
    const maxHeight = lineHeight * rowsMax + border;
    textarea.style.height = 'auto';
    textarea.style.minHeight = `${minHeight}px`;
    const next = Math.min(Math.max(textarea.scrollHeight + border, minHeight), maxHeight);
    textarea.style.height = `${next}px`;
    textarea.style.overflowY = textarea.scrollHeight + border > maxHeight ? 'auto' : 'hidden';
  }, [minRows, maxRows]);

  useIsoLayoutEffect(() => {
    fitHeight();
  }, [current, fitHeight]);

  const rawLimit = characterLimit ?? maxLength;
  const limit = typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : undefined;
  const threshold = Number.isFinite(characterLimitWarningThreshold)
    ? Math.min(Math.max(characterLimitWarningThreshold, 0), 1)
    : 0.9;
  const length = current.length;
  const limitState: 'soft' | 'hard' | undefined =
    limit === undefined ? undefined : length >= limit ? 'hard' : length >= Math.ceil(limit * threshold) ? 'soft' : undefined;

  const canSubmit = !disabled && !readOnly && current.trim().length > 0;

  const commitIfChanged = () => {
    if (initialRef.current !== current) {
      onCommit?.(current);
      initialRef.current = current;
    }
  };

  const submit = () => {
    if (!canSubmit) return;
    commitIfChanged();
    onPromptSubmit?.(current);
    chat?.scrollToBottom();
    if (value === undefined) {
      setCurrent('');
      initialRef.current = '';
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      // Enter that confirms an IME composition (Chinese, Japanese) is not a send.
      event.nativeEvent.isComposing ||
      insertLineBreakOnEnter ||
      processing
    ) {
      return;
    }
    event.preventDefault();
    submit();
  };

  const handleButton = () => {
    if (processing) onStop?.();
    else submit();
    // The button may now be disabled: keep focus in the prompt.
    textareaRef.current?.focus();
  };

  // A click on the empty parts of the box puts the cursor in the text, as in a native field.
  // The attachment row is left alone so its scrollbar can be dragged.
  const handleBoxMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (attachmentsRef.current?.contains(target)) return;
    const hit = target.closest('button, a, input, textarea, select, [tabindex]');
    if (hit && event.currentTarget.contains(hit)) return;
    event.preventDefault();
    textareaRef.current?.focus();
  };

  const describedBy = cx(rest['aria-describedby'], limitState && limitId) || undefined;

  return (
    <div
      className={cx(styles.chatInput, disabled && styles.disabled, readOnly && styles.readonly, className)}
      style={style}
    >
      {hasContent(followUp) && <div className={styles.followUp}>{followUp}</div>}
      <div className={styles.box} onMouseDown={handleBoxMouseDown}>
        {hasContent(attachments) && (
          <div ref={attachmentsRef} className={styles.attachments}>
            {attachments}
          </div>
        )}
        <textarea
          ref={textareaRefs}
          className={styles.textarea}
          rows={minRows}
          value={current}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          maxLength={limit}
          aria-label={textareaLabel}
          {...rest}
          aria-describedby={describedBy}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
            setCurrent(event.target.value);
            onChange?.(event);
          }}
          onFocus={(event: FocusEvent<HTMLTextAreaElement>) => {
            initialRef.current = current;
            onFocus?.(event);
          }}
          onBlur={(event: FocusEvent<HTMLTextAreaElement>) => {
            onBlur?.(event);
            commitIfChanged();
          }}
          onKeyDown={handleKeyDown}
        />
        {limitState && limit !== undefined && (
          <p id={limitId} className={cx(styles.characterLimit, styles[limitState])}>
            <Icon name={limitState === 'hard' ? 'warning' : 'info'} size="sm" />
            {format(limitState === 'hard' ? i18nCharacterLimitReached : i18nCharacterLimitWarning, length, limit)}
          </p>
        )}
        <div className={styles.actionRow}>
          <div className={styles.leftActions}>
            {onAttach && (
              <>
                <IconButton
                  icon="attach"
                  label={attachLabel}
                  variant="tertiary"
                  disabled={disabled || readOnly}
                  onClick={() => fileRef.current?.click()}
                />
                <input
                  ref={fileRef}
                  type="file"
                  className={styles.fileInput}
                  accept={accept}
                  multiple={multipleFiles}
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = '';
                    if (files.length > 0) onAttach(files);
                  }}
                />
              </>
            )}
            {start}
          </div>
          <div className={styles.rightActions}>
            {end}
            <IconButton
              icon={processing ? 'circle-stop' : 'send-right-filled'}
              label={processing ? stopLabel : submitLabel}
              variant="tertiary"
              disabled={disabled || (processing ? !onStop : !canSubmit)}
              onClick={handleButton}
            />
          </div>
        </div>
      </div>
      {hasContent(disclaimer) && <p className={styles.disclaimer}>{disclaimer}</p>}
    </div>
  );
}
