import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import { Spinner } from '../Spinner/Spinner';
import styles from './Upload.module.css';

/**
 * iX UploadFileState: select-file (waiting for files), loading (the app checks or uploads them),
 * upload-failed and upload-succeeded (the app's result).
 */
export type UploadState = 'select-file' | 'loading' | 'upload-failed' | 'upload-succeeded';

/** Why a file was not passed on. */
export type UploadRejectionReason = 'size' | 'type' | 'count';

export interface UploadRejection {
  file: File;
  reason: UploadRejectionReason;
}

export interface UploadProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** File types to accept, as for `<input type="file">`: ".csv,.xlsx", "image/*", "application/pdf". Also checked for dropped files. */
  accept?: string;
  /** Let users pick or drop more than one file. */
  multiple?: boolean;
  /** Pick or drop a folder; all its files are passed on (iX directoryUpload). */
  directoryUpload?: boolean;
  /** Let the text wrap instead of truncating it; the zone grows with it. */
  multiline?: boolean;
  disabled?: boolean;
  /**
   * What the zone shows. The component never uploads anything: set `loading` while your app
   * handles the files, then `upload-failed` or `upload-succeeded`, then back to `select-file`.
   */
  state?: UploadState;
  /** Largest accepted file in bytes. Bigger files are not passed on; the zone says why. */
  maxFileSize?: number;
  /** Prompt in the select-file state. iX default: "+ Drag files here or…". */
  selectFileText?: ReactNode;
  /** Text in the loading state. iX default: "Checking files…". */
  loadingText?: ReactNode;
  /** Text in the upload-failed state. */
  uploadFailedText?: ReactNode;
  /** Text in the upload-succeeded state. */
  uploadSuccessText?: ReactNode;
  /** Label of the button. iX default: "Upload file…" (or "Upload folder…"). */
  i18nUploadFile?: string;
  /** Text while disabled. */
  i18nUploadDisabled?: ReactNode;
  /** Message when files are over `maxFileSize`. Default: '"name" is larger than 10 MB.' */
  fileTooLargeText?: (files: File[], maxFileSize: number) => ReactNode;
  /** Message when files don't match `accept`. Default: '"name" is not an accepted file type.' */
  fileTypeText?: (files: File[], accept: string) => ReactNode;
  /** Message when several files are dropped on a single-file zone. */
  tooManyFilesText?: ReactNode;
  /** The files picked or dropped that pass `accept` and `maxFileSize` (iX filesChanged). */
  onFilesChanged?: (files: File[]) => void;
  /** The files that were not passed on, and why. */
  onFilesRejected?: (rejections: UploadRejection[]) => void;
}

/** "10 MB", "512 kB", "2.5 GB": 1024-based, one decimal at most, a space before the unit. */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'kB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = unit === 0 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[unit]}`;
}

/** Whether a file matches an `accept` list (extensions, "type/*" and exact MIME types). */
export function fileMatchesAccept(file: File, accept: string | undefined): boolean {
  if (!accept || !accept.trim()) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
    .some((token) => {
      if (token.startsWith('.')) return name.endsWith(token);
      if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
      return type === token;
    });
}

function defaultTooLarge(files: File[], maxFileSize: number): string {
  const limit = formatFileSize(maxFileSize);
  return files.length === 1 ? `"${files[0]!.name}" is larger than ${limit}.` : `${files.length} files are larger than ${limit}.`;
}

function defaultWrongType(files: File[]): string {
  return files.length === 1
    ? `"${files[0]!.name}" is not an accepted file type.`
    : `${files.length} files are not an accepted file type.`;
}

/**
 * A zone to drop files on, with a button that opens the file picker (iX upload). It checks type
 * and size and hands the files to the app; the app uploads them and sets `state`.
 */
export function Upload({
  accept,
  multiple = false,
  directoryUpload = false,
  multiline = false,
  disabled = false,
  state = 'select-file',
  maxFileSize,
  selectFileText,
  loadingText,
  uploadFailedText = 'Upload failed. Please try again.',
  uploadSuccessText = 'Upload successful',
  i18nUploadFile,
  i18nUploadDisabled = 'File upload currently not possible.',
  fileTooLargeText = defaultTooLarge,
  fileTypeText = defaultWrongType,
  tooManyFilesText = 'Drop one file at a time.',
  onFilesChanged,
  onFilesRejected,
  className,
  'aria-label': ariaLabel,
  ...rest
}: UploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileOver, setFileOver] = useState(false);
  // Why the last files were refused. Shown until new files arrive or the app changes the state.
  const [rejection, setRejection] = useState<ReactNode>(null);
  const [rejectedFor, setRejectedFor] = useState(state);
  if (rejectedFor !== state) {
    setRejectedFor(state);
    setRejection(null);
  }

  const loading = state === 'loading';
  const blocked = disabled || loading;

  const handleFiles = (list: FileList | File[] | null | undefined) => {
    if (blocked) return;
    const files = list ? Array.from(list) : [];
    if (files.length === 0) return;
    const rejections: UploadRejection[] = [];
    let accepted = files;
    if (!multiple && !directoryUpload && files.length > 1) {
      rejections.push(...files.map((file) => ({ file, reason: 'count' as const })));
      accepted = [];
    }
    // The picker already filters by `accept`; drops and folders don't, so check every file.
    const wrongType = accepted.filter((file) => !fileMatchesAccept(file, accept));
    const tooLarge = accepted.filter((file) => maxFileSize !== undefined && fileMatchesAccept(file, accept) && file.size > maxFileSize);
    rejections.push(...wrongType.map((file) => ({ file, reason: 'type' as const })));
    rejections.push(...tooLarge.map((file) => ({ file, reason: 'size' as const })));
    accepted = accepted.filter((file) => !wrongType.includes(file) && !tooLarge.includes(file));

    const messages: ReactNode[] = [];
    if (rejections.some((r) => r.reason === 'count')) messages.push(tooManyFilesText);
    if (wrongType.length > 0) messages.push(fileTypeText(wrongType, accept ?? ''));
    if (tooLarge.length > 0 && maxFileSize !== undefined) messages.push(fileTooLargeText(tooLarge, maxFileSize));
    setRejection(
      messages.length === 0 ? null : messages.length === 1 ? messages[0] : messages.map((m, i) => <span key={i}>{m} </span>),
    );

    if (rejections.length > 0) onFilesRejected?.(rejections);
    if (accepted.length > 0) onFilesChanged?.(accepted);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (blocked) return;
    const { dataTransfer } = event;
    if (!dataTransfer) return;
    const types = Array.from(dataTransfer.types ?? []);
    const fileCount = Array.from(dataTransfer.items ?? []).filter((item) => item.kind === 'file').length;
    event.preventDefault();
    if (!types.includes('Files') || (!multiple && !directoryUpload && fileCount > 1)) {
      // Not files, or too many for this zone: show the "no drop" cursor.
      dataTransfer.dropEffect = 'none';
      setFileOver(false);
      return;
    }
    const moveOnly = dataTransfer.effectAllowed === 'move' || dataTransfer.effectAllowed === 'linkMove';
    dataTransfer.dropEffect = moveOnly ? 'move' : 'copy';
    setFileOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    // Moving onto the button or the text inside the zone is not leaving it.
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    setFileOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setFileOver(false);
    if (blocked) return;
    handleFiles(event.dataTransfer?.files);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files);
    // Lets the same file be picked again after it changed (as iX does).
    event.target.value = '';
  };

  const folderAttributes: Record<string, string> = directoryUpload ? { webkitdirectory: '', directory: '' } : {};
  const buttonLabel = i18nUploadFile ?? (directoryUpload ? 'Upload folder…' : 'Upload file…');
  const name = ariaLabel ?? (directoryUpload ? 'Upload folder' : 'Upload files');

  let stateContent: ReactNode;
  if (disabled) {
    stateContent = <span className={styles.text}>{i18nUploadDisabled}</span>;
  } else if (state === 'loading') {
    stateContent = (
      <>
        <Spinner size="lg" variant="primary" className={styles.spinner} />
        <span className={styles.text}>{loadingText ?? (directoryUpload ? 'Checking folder…' : 'Checking files…')}</span>
      </>
    );
  } else if (state === 'upload-failed' || rejection) {
    stateContent = (
      <>
        <Icon name="error" size="lg" className={cx(styles.stateIcon, styles.iconError)} />
        <span className={styles.text}>{rejection ?? uploadFailedText}</span>
      </>
    );
  } else if (state === 'upload-succeeded') {
    stateContent = (
      <>
        <Icon name="success" size="lg" className={cx(styles.stateIcon, styles.iconSuccess)} />
        <span className={styles.text}>{uploadSuccessText}</span>
      </>
    );
  } else {
    stateContent = (
      <span className={styles.text}>{selectFileText ?? (directoryUpload ? '+ Drag folder here or…' : '+ Drag files here or…')}</span>
    );
  }

  return (
    <div
      {...rest}
      role="group"
      aria-label={name}
      aria-disabled={blocked || undefined}
      aria-busy={loading || undefined}
      className={cx(
        styles.upload,
        fileOver && !loading && !disabled && styles.fileOver,
        loading && styles.checking,
        disabled && styles.disabled,
        multiline && styles.multiline,
        className,
      )}
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <span className={styles.state} role="status">
        {stateContent}
      </span>
      <div className={styles.action}>
        <input
          ref={inputRef}
          type="file"
          className={styles.browser}
          tabIndex={-1}
          aria-hidden="true"
          accept={accept}
          multiple={multiple || directoryUpload}
          disabled={blocked}
          onChange={handleChange}
          {...folderAttributes}
        />
        <Button variant="secondary" disabled={blocked} onClick={() => inputRef.current?.click()}>
          {buttonLabel}
        </Button>
      </div>
    </div>
  );
}
