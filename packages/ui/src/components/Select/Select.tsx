import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { mergeRefs, useControllableState, useDismiss, useElementSize, useIsoLayoutEffect } from '../../utils/hooks';
import { useFloatingPosition } from '../../utils/position';
import { Field, fieldMessage } from '../Field/Field';
import type { FieldMessageProps } from '../Field/Field';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import inputStyles from '../Input/Input.module.css';
import styles from './Select.module.css';

export interface SelectOption<V extends string = string> {
  value: V;
  label: string;
  description?: string;
  icon?: IconName;
  disabled?: boolean;
}

interface BaseProps<V extends string> extends FieldMessageProps {
  options: ReadonlyArray<SelectOption<V>>;
  label?: ReactNode;
  /** Accessible name when there is no visible label. */
  'aria-label'?: string;
  placeholder?: string;
  /** md is the iX select (32 px). sm (24 px) and lg (40 px) are extra sizes. */
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  /** Shows the value without letting it change. */
  readOnly?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  /** Fixed field width (e.g. in a filter bar). */
  width?: number | string;
  /** Accessible name of the clear button. */
  clearLabel?: string;
  /**
   * Form field name. With it, the chosen value(s) are submitted with a surrounding <form> (as
   * hidden inputs), and `required` takes part in the form's native validation, as iX's select does.
   */
  name?: string;
}

export interface SelectProps<V extends string = string> extends BaseProps<V> {
  value?: V | null;
  defaultValue?: V | null;
  onChange?: (value: V | null) => void;
  /** Show a clear button in the field when there is a value (iX allowClear). */
  clearable?: boolean;
}

export interface MultiSelectProps<V extends string = string> extends BaseProps<V> {
  value?: V[];
  defaultValue?: V[];
  onChange?: (value: V[]) => void;
  /** Text when nothing is chosen, e.g. "All lines". Defaults to the placeholder. */
  allLabel?: string;
  /** Show a clear button in the field when something is chosen. Default true. */
  clearable?: boolean;
}

/**
 * Choose one value from a known list (iX select). Type to jump, arrows to move, Enter to choose,
 * Escape to close. With `clearable`, a clear button sits in the field; Delete also clears.
 */
export function Select<V extends string = string>({
  value,
  defaultValue = null,
  onChange,
  clearable,
  ...rest
}: SelectProps<V>) {
  const [current, setCurrent] = useControllableState<V | null>(value, defaultValue, onChange);
  const selected = rest.options.find((o) => o.value === current);
  return (
    <ListboxSelect
      {...rest}
      multiple={false}
      isSelected={(v) => v === current}
      onPick={(v) => setCurrent(v)}
      onClear={clearable && current != null ? () => setCurrent(null) : undefined}
      formValues={current != null ? [current] : []}
      display={selected ? selected.label : undefined}
      displayIcon={selected?.icon}
    />
  );
}

/**
 * Choose any number of values (iX select, mode multiple). The chosen values show as chips in the
 * field; the ones that don't fit collapse into a "+N" chip.
 */
export function MultiSelect<V extends string = string>({
  value,
  defaultValue = [],
  onChange,
  allLabel,
  clearable = true,
  ...rest
}: MultiSelectProps<V>) {
  const [current, setCurrent] = useControllableState<V[]>(value, defaultValue, onChange);
  const chosen = rest.options.filter((o) => current.includes(o.value));
  return (
    <ListboxSelect
      {...rest}
      multiple
      isSelected={(v) => current.includes(v)}
      onPick={(v) => setCurrent(current.includes(v) ? current.filter((x) => x !== v) : [...current, v])}
      onClear={clearable && current.length > 0 ? () => setCurrent([]) : undefined}
      chips={chosen}
      onRemove={(v) => setCurrent(current.filter((x) => x !== v))}
      formValues={current}
      display={chosen.length === 0 ? allLabel : undefined}
      placeholder={rest.placeholder ?? allLabel}
    />
  );
}

interface ListboxSelectProps<V extends string> extends BaseProps<V> {
  multiple: boolean;
  isSelected: (value: V) => boolean;
  onPick: (value: V) => void;
  onClear?: () => void;
  display?: string;
  displayIcon?: IconName;
  chips?: ReadonlyArray<SelectOption<V>>;
  onRemove?: (value: V) => void;
  /** The chosen values, for form submission and native validity. */
  formValues: readonly string[];
}

/** Elements inside the field that handle their own clicks. */
const OWN_CLICK = '[data-own-click]';

function ListboxSelect<V extends string>({
  options,
  label,
  placeholder = 'Select an option',
  size = 'md',
  disabled,
  readOnly,
  required,
  id,
  className,
  width,
  clearLabel = 'Clear selection',
  multiple,
  isSelected,
  onPick,
  onClear,
  display,
  displayIcon,
  chips,
  onRemove,
  formValues,
  name,
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
  ...rest
}: ListboxSelectProps<V>) {
  const autoId = useId();
  const triggerId = id ?? autoId;
  const listId = `${triggerId}-list`;
  const messageId = `${triggerId}-message`;
  const messages = { helperText, invalidText, warningText, infoText, validText };
  const { state, text } = fieldMessage(messages);
  const locked = disabled || readOnly;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Keyboard navigation in the list moves the focus ring from the field to the active option.
  const [keyboardNav, setKeyboardNav] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: '', at: 0 });
  const { style, anchorHidden } = useFloatingPosition(open, boxRef, listRef, 'bottom-start', { matchWidth: true });
  useDismiss(open, [boxRef, listRef], () => setOpen(false));
  // A list whose field scrolled out of view would hang at the viewport edge: close it.
  useEffect(() => {
    if (open && anchorHidden) setOpen(false);
  }, [open, anchorHidden]);

  const enabled = useMemo(() => options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0), [options]);

  const openList = (byKeyboard: boolean) => {
    if (locked) return;
    const first = options.findIndex((o) => isSelected(o.value) && !o.disabled);
    setActive(first >= 0 ? first : (enabled[0] ?? -1));
    setKeyboardNav(byKeyboard);
    setOpen(true);
  };

  useEffect(() => {
    if (locked) setOpen(false);
  }, [locked]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const pick = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    onPick(option.value);
    if (!multiple) {
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const clear = () => {
    onClear?.();
    triggerRef.current?.focus();
  };

  const move = (delta: number) => {
    if (enabled.length === 0) return;
    const position = enabled.indexOf(active);
    const next =
      position < 0 ? (delta > 0 ? 0 : enabled.length - 1) : Math.min(enabled.length - 1, Math.max(0, position + delta));
    setActive(enabled[next]!);
    setKeyboardNav(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const key = event.key;
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        event.preventDefault();
        openList(true);
      } else if ((key === 'Delete' || key === 'Backspace') && onClear && !locked) {
        // Shortcut for the clear button.
        event.preventDefault();
        onClear();
      }
      return;
    }
    switch (key) {
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        break;
      case 'Home':
        event.preventDefault();
        setActive(enabled[0] ?? -1);
        setKeyboardNav(true);
        break;
      case 'End':
        event.preventDefault();
        setActive(enabled[enabled.length - 1] ?? -1);
        setKeyboardNav(true);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        pick(active);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        if (key.length === 1 && /\S/.test(key)) {
          const now = Date.now();
          typeahead.current.text = now - typeahead.current.at > 600 ? key : typeahead.current.text + key;
          typeahead.current.at = now;
          const query = typeahead.current.text.toLowerCase();
          const match = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(query));
          if (match >= 0) {
            setActive(match);
            setKeyboardNav(true);
          }
        }
    }
  };

  const chipList = chips ?? [];
  const { visible, measureRef, contentRef } = useChipOverflow(chipList);
  const hidden = chipList.slice(visible);
  const summary = chipList.map((c) => c.label).join(', ');
  const showClear = !!onClear && !locked;
  const activeId = open && active >= 0 ? `${listId}-${active}` : undefined;

  const renderChip = (option: SelectOption<V>, measuring = false) => (
    <span
      key={option.value}
      className={cx(styles.chip, (locked || !onRemove) && styles.chipStatic)}
      title={measuring ? undefined : option.label}
      data-chip=""
      // Hidden per chip too: aria-hidden on a display: contents parent isn't honored everywhere.
      aria-hidden="true"
    >
      <span className={styles.chipText}>{option.label}</span>
      {!locked && onRemove && (
        <button
          type="button"
          tabIndex={-1}
          className={cx(inputStyles.iconButton, inputStyles.oval, styles.chipRemove)}
          aria-label={`Remove ${option.label}`}
          data-own-click=""
          // Keep the focus on the field; keyboard users toggle the option in the list instead.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            onRemove(option.value);
            triggerRef.current?.focus();
          }}
        >
          <Icon name="close-small" size="sm" />
        </button>
      )}
    </span>
  );

  return (
    <Field label={label} required={required} htmlFor={triggerId} messageId={messageId} className={className} {...messages}>
      <div
        ref={boxRef}
        className={cx(
          styles.select,
          styles[size],
          !locked && state === 'invalid' && styles.invalid,
          !locked && state === 'warning' && styles.warning,
          !locked && state === 'info' && styles.info,
          disabled && styles.disabled,
          readOnly && !disabled && styles.readOnly,
          open && styles.open,
          open && keyboardNav && styles.listFocus,
        )}
        style={width !== undefined ? { width } : undefined}
        // The whole field opens the list, as in iX; the trigger button keeps the focus.
        onMouseDown={(event) => {
          if (locked || (event.target as HTMLElement).closest(OWN_CLICK)) return;
          event.preventDefault();
          triggerRef.current?.focus();
        }}
        onClick={(event) => {
          if (locked || (event.target as HTMLElement).closest(OWN_CLICK)) return;
          // A click forwarded from the label doesn't focus the button in every browser.
          triggerRef.current?.focus();
          if (open) setOpen(false);
          else openList(event.detail === 0);
        }}
      >
        {/* Form participation: the value(s) are submitted under `name`, and a required, empty
            select blocks submission through the browser's own validation (focus goes to the field). */}
        {name && formValues.map((v) => <input key={v} type="hidden" name={name} value={v} />)}
        {required && !locked && (
          <input
            className={styles.validity}
            tabIndex={-1}
            aria-hidden="true"
            required
            value={formValues.length > 0 ? 'chosen' : ''}
            onChange={() => {}}
            onFocus={() => triggerRef.current?.focus()}
            data-own-click
          />
        )}
        <div ref={contentRef} className={styles.content}>
          {chipList.length > 0 && (
            <>
              {/* Mirrors the trigger's value for sighted users; the trigger text carries it for screen readers. */}
              <span className={styles.chips} aria-hidden="true">
                {chipList.slice(0, visible).map((c) => renderChip(c))}
                {hidden.length > 0 && (
                  <span
                    className={cx(styles.chip, styles.chipStatic, styles.more)}
                    title={hidden.map((c) => c.label).join(', ')}
                    aria-hidden="true"
                  >
                    +{hidden.length}
                  </span>
                )}
              </span>
              <span ref={measureRef} className={styles.measure} aria-hidden="true">
                {chipList.map((c) => renderChip(c, true))}
                <span className={cx(styles.chip, styles.chipStatic, styles.more)} data-more="">
                  +{chipList.length}
                </span>
              </span>
            </>
          )}
          <button
            ref={triggerRef}
            id={triggerId}
            type="button"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={activeId}
            aria-label={rest['aria-label']}
            aria-invalid={state === 'invalid' || undefined}
            aria-describedby={text ? messageId : undefined}
            aria-required={required || undefined}
            aria-readonly={readOnly || undefined}
            disabled={disabled}
            className={styles.trigger}
            onKeyDown={onKeyDown}
          >
            {chipList.length > 0 ? (
              <span className="ixa-visually-hidden">{summary}</span>
            ) : (
              <>
                {displayIcon && <Icon name={displayIcon} size="sm" className={styles.valueIcon} />}
                <span className={cx(styles.value, !display && styles.placeholder)}>
                  {display ?? (disabled || readOnly ? '' : placeholder)}
                </span>
              </>
            )}
          </button>
        </div>
        {showClear && (
          <button
            type="button"
            className={cx(inputStyles.iconButton, inputStyles.oval, styles.clear)}
            aria-label={clearLabel}
            data-own-click=""
            onClick={clear}
          >
            <Icon name="clear" size="sm" />
          </button>
        )}
        {!locked && (
          <span className={cx(inputStyles.iconButton, styles.chevron)} aria-hidden="true">
            <Icon name={open ? 'chevron-up-small' : 'chevron-down-small'} size="sm" />
          </span>
        )}
      </div>
      {open && (
        <Portal>
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            aria-labelledby={triggerId}
            className={styles.list}
            style={style}
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.length === 0 && <li className={styles.empty}>No options</li>}
            {options.map((option, index) => {
              const selected = isSelected(option.value);
              return (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={option.disabled || undefined}
                  className={cx(
                    styles.option,
                    index === active && (keyboardNav ? styles.focused : styles.active),
                    selected && styles.selected,
                    option.disabled && styles.optionDisabled,
                    option.description && styles.twoLine,
                  )}
                  onMouseMove={() => {
                    if (option.disabled) return;
                    if (active !== index) setActive(index);
                    if (keyboardNav) setKeyboardNav(false);
                  }}
                  onClick={() => pick(index)}
                >
                  <span className={styles.check} aria-hidden="true">
                    {selected && <Icon name="single-check" size="sm" />}
                  </span>
                  {option.icon && <Icon name={option.icon} size="md" className={styles.optionIcon} />}
                  <span className={styles.optionText}>
                    <span className={styles.optionLabel}>{option.label}</span>
                    {option.description && <span className={styles.description}>{option.description}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </Portal>
      )}
    </Field>
  );
}

/**
 * How many chips fit in the field next to a "+N" chip. Chips are measured in a hidden copy of
 * the row, then the visible row shows that many (at least one).
 */
function useChipOverflow<V extends string>(chips: ReadonlyArray<SelectOption<V>>) {
  const [sizeRef, size] = useElementSize<HTMLDivElement>();
  const contentNode = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(chips.length);
  const key = chips.map((c) => `${c.value}\u0001${c.label}`).join('\u0000');

  useIsoLayoutEffect(() => {
    const layer = measureRef.current;
    const content = contentNode.current;
    if (!layer || !content || chips.length === 0) {
      setVisible(chips.length);
      return;
    }
    const chipEls = Array.from(layer.querySelectorAll<HTMLElement>('[data-chip]'));
    const more = layer.querySelector<HTMLElement>('[data-more]');
    const outer = (el: HTMLElement | null) => {
      if (!el) return 0;
      const s = getComputedStyle(el);
      return el.getBoundingClientRect().width + (parseFloat(s.marginLeft) || 0) + (parseFloat(s.marginRight) || 0);
    };
    const widths = chipEls.map(outer);
    const moreWidth = outer(more);
    const available = content.clientWidth;
    let used = 0;
    let count = 0;
    for (let i = 0; i < widths.length; i++) {
      const left = widths.length - i - 1;
      const need = used + widths[i]! + (left > 0 ? moreWidth : 0);
      if (count > 0 && need > available) break;
      used += widths[i]!;
      count++;
    }
    setVisible(count);
  }, [key, size.width]);

  const contentRef = useMemo(() => mergeRefs(sizeRef, contentNode), [sizeRef]);
  return { visible: Math.min(visible, chips.length), measureRef, contentRef };
}
