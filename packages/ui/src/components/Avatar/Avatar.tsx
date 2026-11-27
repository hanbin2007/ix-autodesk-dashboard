import type { HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import styles from './Avatar.module.css';

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  /** The person's name: gives the initials and the accessible name. Empty shows the iX placeholder. */
  name: string;
  image?: string;
  /** Initials to show instead of the ones taken from `name` (iX `initials`). */
  initials?: string;
  /** sm (32px) is the iX avatar; the others use the iX avatar size tokens. */
  size?: '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]![0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** The iX person placeholder (shown when there is no name, initials or picture). */
function Placeholder() {
  return (
    <svg className={styles.placeholder} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        className={styles.placeholderBackground}
        d="M16 0C7.163 0 0 7.163 0 16s7.163 16 16 16 16-7.163 16-16c0-4.243-1.686-8.313-4.686-11.314C24.314 1.686 20.244 0 16 0z"
      />
      <path
        className={styles.placeholderPerson}
        d="M17.897 17.91c3.8-.018 7.358 1.875 9.485 5.046-2.417 3.999-6.734 6.434-11.382 6.42-4.648.014-8.965-2.421-11.382-6.42 2.127-3.171 5.685-5.064 9.485-5.045h3.794zM15.821 2.129c3.682 0 6.667 2.984 6.667 6.666 0 3.682-2.985 6.667-6.667 6.667s-6.667-2.985-6.667-6.667 2.985-6.666 6.667-6.666z"
      />
    </svg>
  );
}

/** A person (iX avatar): their picture, their initials, or the person placeholder. */
export function Avatar({ name, image, initials: shownInitials, size = 'sm', className, ...rest }: AvatarProps) {
  const text = shownInitials ?? (name.trim() ? initials(name) : '');
  return (
    <span
      // A nameless placeholder is decoration; a named avatar is an image of that person.
      role={name ? 'img' : undefined}
      aria-label={name || undefined}
      aria-hidden={name ? undefined : true}
      className={cx(styles.avatar, styles[`s${size}`], !image && !text && styles.empty, className)}
      {...rest}
    >
      {image ? (
        <img src={image} alt="" />
      ) : text ? (
        <span className={styles.initials} aria-hidden="true">
          {text}
        </span>
      ) : (
        <Placeholder />
      )}
    </span>
  );
}
