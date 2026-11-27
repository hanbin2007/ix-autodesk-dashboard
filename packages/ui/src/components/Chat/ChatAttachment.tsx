import type { HTMLAttributes, Ref } from 'react';
import { cx } from '../../utils/cx';
import { Chip } from '../Chip/Chip';
import type { IconName } from '../Icon/Icon';
import { Spinner } from '../Spinner/Spinner';
import styles from './ChatAttachment.module.css';

/** Upload status: `loading` shows a spinner, `failed` a danger chip with the error icon. */
export type ChatAttachmentStatus = 'default' | 'loading' | 'failed';

export interface ChatAttachmentProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'onClick'> {
  /** Name of the attached file. Long names truncate before the extension. */
  fileName: string;
  /** Upload status of the attachment. */
  status?: ChatAttachmentStatus;
  /** Icon before the file name (status `default` only). iX default: txt-document. */
  icon?: IconName;
  /** Hide the remove button, e.g. for attachments of a sent message. */
  hideRemoveButton?: boolean;
  /**
   * Makes the chip a button that calls `onAttachmentClick` (status `default` only), e.g. to open a
   * preview. Defaults to true when `onAttachmentClick` is set.
   */
  previewSupported?: boolean;
  /** Accessible name of the remove button. Default: "Remove" and the file name. */
  removeAriaLabel?: string;
  /** Read out after the file name while uploading. */
  loadingLabel?: string;
  /** Read out after the file name when the upload failed. */
  failedLabel?: string;
  /** iX `attachmentClick`: the chip was clicked (with `previewSupported`). */
  onAttachmentClick?: () => void;
  /** iX `removeClick`: the remove button was clicked. */
  onRemoveClick?: () => void;
  ref?: Ref<HTMLSpanElement>;
}

function splitFileName(fileName: string) {
  const name = fileName.trim();
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return { base: name, extension: '' };
  return { base: name.slice(0, dot), extension: name.slice(dot) };
}

/**
 * A file attached to a prompt (iX chat attachment). Put it in the `attachments` of a ChatInput
 * (removable while uploading and after) or of a ChatUserMessage (with `hideRemoveButton`).
 */
export function ChatAttachment({
  fileName,
  status = 'default',
  icon = 'txt-document',
  hideRemoveButton = false,
  previewSupported,
  removeAriaLabel,
  loadingLabel = 'Uploading',
  failedLabel = 'Upload failed',
  onAttachmentClick,
  onRemoveClick,
  className,
  ref,
  ...rest
}: ChatAttachmentProps) {
  const canPreview = (previewSupported ?? onAttachmentClick !== undefined) && status === 'default';
  const { base, extension } = splitFileName(fileName);
  const chipIcon: IconName | undefined = status === 'loading' ? undefined : status === 'failed' ? 'error' : icon;

  return (
    <span ref={ref} className={cx(styles.attachment, canPreview && styles.previewSupported, className)} {...rest}>
      <Chip
        className={styles.chip}
        variant={status === 'failed' ? 'danger' : 'neutral'}
        outline
        icon={chipIcon}
        onClick={canPreview ? () => onAttachmentClick?.() : undefined}
        onClose={hideRemoveButton ? undefined : () => onRemoveClick?.()}
        closeLabel={removeAriaLabel ?? `Remove ${fileName}`}
      >
        <span className={styles.content}>
          {status === 'loading' ? (
            <span className={styles.statusContent}>
              <Spinner size="xxs" variant="primary" className={styles.spinner} />
              <span className={styles.statusLabel}>{fileName}</span>
            </span>
          ) : status === 'failed' ? (
            <span className={styles.statusLabel}>{fileName}</span>
          ) : (
            <span className={styles.fileName} title={fileName}>
              <span className={styles.fileNameBase}>{base || fileName}</span>
              {extension && <span className={styles.fileNameExtension}>{extension}</span>}
            </span>
          )}
          {status !== 'default' && (
            <span className="ixa-visually-hidden">{`, ${status === 'loading' ? loadingLabel : failedLabel}`}</span>
          )}
        </span>
      </Chip>
    </span>
  );
}
