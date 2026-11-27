import type { MouseEvent } from 'react';
import { useControllableState } from '../../utils/hooks';
import { Button } from '../Button/Button';
import type { ButtonProps, ButtonVariant } from '../Button/Button';
import { IconButton } from '../IconButton/IconButton';
import type { IconButtonProps } from '../IconButton/IconButton';

/** The iX toggle button variants (the button variants without danger). */
export type ToggleButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'subtle-primary'
  | 'subtle-secondary'
  | 'subtle-tertiary';

interface PressedProps {
  /** Pressed (controlled). Shown with the iX pressed look and announced with aria-pressed. */
  pressed?: boolean;
  /** Starting state when uncontrolled. */
  defaultPressed?: boolean;
  /** Called with the new state when the button is clicked (iX pressedChange). */
  onPressedChange?: (pressed: boolean) => void;
}

export interface ToggleButtonProps extends Omit<ButtonProps, 'variant' | 'pressed' | 'href'>, PressedProps {
  /** iX default: subtle-primary. */
  variant?: ToggleButtonVariant;
}

/** Toggles its own state on click, unless the click handler called preventDefault. */
function usePressed(
  { pressed, defaultPressed = false, onPressedChange }: PressedProps,
  onClick: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined,
): [boolean, (event: MouseEvent<HTMLButtonElement>) => void] {
  const [isPressed, setPressed] = useControllableState(pressed, defaultPressed, onPressedChange);
  return [
    isPressed,
    (event) => {
      onClick?.(event);
      if (!event.defaultPrevented) setPressed(!isPressed);
    },
  ];
}

/** "trend-upward" becomes "Trend upward": iX names an unnamed icon-only toggle after its icon. */
function labelFromIcon(icon: string): string {
  const words = icon.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * A button that stays pressed until clicked again (iX toggle button): a view option, a filter, a
 * mode. Label and icons as on Button. For a set of exclusive choices use SegmentedControl.
 */
export function ToggleButton({
  pressed,
  defaultPressed,
  onPressedChange,
  variant = 'subtle-primary',
  onClick,
  ...rest
}: ToggleButtonProps) {
  const [isPressed, toggle] = usePressed({ pressed, defaultPressed, onPressedChange }, onClick);
  const iconOnly = rest.children == null || rest.children === false || rest.children === '';
  const unnamed = iconOnly && !rest['aria-label'] && !rest['aria-labelledby'] && rest.icon;
  return (
    <Button
      {...rest}
      aria-label={unnamed && rest.icon ? labelFromIcon(rest.icon) : rest['aria-label']}
      variant={variant}
      pressed={isPressed}
      onClick={toggle}
    />
  );
}

export interface IconToggleButtonProps extends Omit<IconButtonProps, 'pressed' | 'variant'>, PressedProps {
  /** Any iX button variant. iX default: subtle-primary. */
  variant?: ButtonVariant;
  /**
   * Older iX look without a background or frame. Ignored by iX 6; here it picks `subtle-tertiary`
   * when no `variant` is given.
   */
  ghost?: boolean;
  /** Older iX outlined look. Ignored by iX 6; here it picks `subtle-secondary` when no `variant` is given. */
  outline?: boolean;
}

/**
 * An icon-only button that stays pressed until clicked again (iX icon toggle button), such as
 * "Show grid" or "Mute alarms". `label` names it and is its tooltip.
 */
export function IconToggleButton({
  pressed,
  defaultPressed,
  onPressedChange,
  variant,
  ghost,
  outline,
  onClick,
  ...rest
}: IconToggleButtonProps) {
  const [isPressed, toggle] = usePressed({ pressed, defaultPressed, onPressedChange }, onClick);
  const resolved: ButtonVariant = variant ?? (ghost ? 'subtle-tertiary' : outline ? 'subtle-secondary' : 'subtle-primary');
  return <IconButton {...rest} variant={resolved} pressed={isPressed} onClick={toggle} />;
}
