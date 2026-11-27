import { Children } from 'react';
import type { ReactNode } from 'react';
import { Chip } from '../Chip/Chip';
import type { ChipProps } from '../Chip/Chip';

export interface FilterChipProps extends Omit<ChipProps, 'filter' | 'variant' | 'outline' | 'onClose' | 'closeLabel'> {
  /** The filter, for example "Line = Line 2". */
  children: ReactNode;
  /** Shows the chip without its close button; it still reads as a filter (iX readonly). */
  readonly?: boolean;
  /** Hides the close button, e.g. for a "+3" overflow chip (iX hideCloseButton). */
  hideCloseButton?: boolean;
  /** Called when the close button is pressed (iX closeClick). */
  onCloseClick?: () => void;
  /** Accessible name of the close button. Default: "Remove" and the chip text (iX ariaLabelCloseIconButton). */
  ariaLabelCloseIconButton?: string;
}

/** Plain text of the children, for the native tooltip iX shows on a truncated chip. */
function textOf(children: ReactNode): string | undefined {
  const parts = Children.toArray(children);
  if (!parts.every((part) => typeof part === 'string' || typeof part === 'number')) return undefined;
  return parts.join('');
}

/**
 * An applied filter with a close button (iX filter chip): 24 px, accent frame and text. The same
 * look as `<Chip filter>`, under the iX name. Without `onCloseClick`, or when disabled or
 * read-only, there is no close button.
 */
export function FilterChip({
  children,
  readonly = false,
  hideCloseButton = false,
  onCloseClick,
  ariaLabelCloseIconButton,
  disabled,
  title,
  ...rest
}: FilterChipProps) {
  const closable = Boolean(onCloseClick) && !disabled && !readonly && !hideCloseButton;
  return (
    <Chip
      {...rest}
      filter
      disabled={disabled}
      title={title ?? textOf(children)}
      onClose={closable ? onCloseClick : undefined}
      closeLabel={ariaLabelCloseIconButton}
    >
      {children}
    </Chip>
  );
}
