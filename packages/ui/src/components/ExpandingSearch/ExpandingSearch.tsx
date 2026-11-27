import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import type { ButtonVariant } from '../Button/Button';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './ExpandingSearch.module.css';

export interface ExpandingSearchProps {
  /** The search text (controlled). */
  value?: string;
  /** Starting text when uncontrolled. A non-empty value starts expanded. */
  defaultValue?: string;
  /** Called on every keystroke and when cleared (iX valueChange). */
  onValueChange?: (value: string) => void;
  /** iX default: "Enter text here". */
  placeholder?: string;
  /** Icon of the button and of the open field. Default: search. */
  icon?: IconName;
  /** Variant of the collapsed button. iX default: tertiary. */
  variant?: ButtonVariant;
  /** When expanded, fill the parent's width instead of 160 px (120 px compact). */
  fullWidth?: boolean;
  /** Accessible name of the button. Default: "Open search", or "Close search" while expanded. */
  ariaLabelSearchIconButton?: string;
  /** Accessible name of the clear button. */
  ariaLabelClearIconButton?: string;
  /** Accessible name of the text field. */
  ariaLabelSearchInput?: string;
  /** Called when the field opens or closes. */
  onExpandedChange?: (expanded: boolean) => void;
  name?: string;
  className?: string;
}

/**
 * A search button that opens into a search field (iX expanding search), for toolbars and headers
 * with little room. The field closes again when it is left empty. Escape clears the text, or
 * closes the empty field.
 */
export function ExpandingSearch({
  value,
  defaultValue = '',
  onValueChange,
  placeholder = 'Enter text here',
  icon = 'search',
  variant = 'tertiary',
  fullWidth = false,
  ariaLabelSearchIconButton,
  ariaLabelClearIconButton = 'Clear search',
  ariaLabelSearchInput = 'Search input',
  onExpandedChange,
  name,
  className,
}: ExpandingSearchProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [text, setText] = useControllableState(value, defaultValue, onValueChange);
  const [expanded, setExpandedState] = useState(() => text !== '');
  const focusOnExpand = useRef(false);

  const setExpanded = (next: boolean) => {
    if (next === expanded) return;
    setExpandedState(next);
    onExpandedChange?.(next);
  };

  // Text set from outside opens the field, so it never hides a filter that applies.
  if (text !== '' && !expanded) {
    setExpandedState(true);
  }

  useEffect(() => {
    if (expanded && focusOnExpand.current) {
      focusOnExpand.current = false;
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [expanded]);

  const expand = () => {
    focusOnExpand.current = true;
    setExpanded(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    if (text !== '') {
      setText('');
    } else {
      setExpanded(false);
      buttonRef.current?.focus();
    }
  };

  return (
    <div className={cx(styles.expandingSearch, expanded && styles.expanded, fullWidth && styles.fullWidth, className)}>
      <IconButton
        ref={buttonRef}
        icon={icon}
        label={ariaLabelSearchIconButton ?? (expanded ? 'Close search' : 'Open search')}
        variant={expanded ? 'tertiary' : variant}
        size={expanded ? '16' : '24'}
        iconColor={expanded ? '--si-sys-color-text-primary' : undefined}
        tabIndex={expanded ? -1 : 0}
        aria-expanded={expanded}
        aria-controls={inputId}
        className={cx(styles.searchButton, expanded && styles.searchButtonExpanded)}
        onClick={expand}
      />
      <div className={cx(styles.inputContainer, !expanded && styles.collapsed)}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="searchbox"
          name={name}
          className={cx(styles.input, expanded ? styles.opacityAfter : styles.opacityBefore)}
          placeholder={placeholder}
          value={text}
          tabIndex={expanded ? 0 : -1}
          aria-hidden={expanded ? undefined : true}
          aria-label={ariaLabelSearchInput}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => {
            if (text === '') setExpanded(false);
          }}
          onKeyDown={onKeyDown}
        />
        {text !== '' && (
          <IconButton
            icon="clear"
            label={ariaLabelClearIconButton}
            variant="subtle-tertiary"
            size="16"
            noTooltip
            className={styles.clearButton}
            onClick={() => {
              setText('');
              inputRef.current?.focus();
            }}
          />
        )}
      </div>
    </div>
  );
}
