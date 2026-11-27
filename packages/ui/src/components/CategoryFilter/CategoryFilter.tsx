import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { useDismiss } from '../../utils/hooks';
import { useFloatingPosition } from '../../utils/position';
import { Button } from '../Button/Button';
import { FilterChip } from '../FilterChip/FilterChip';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './CategoryFilter.module.css';

/** iX LogicalFilterOperator: how a category filter compares. */
export type LogicalFilterOperator = 'Equal' | 'Not equal';

/** One category users can filter by: its label and the values offered for it. */
export interface CategoryFilterCategory {
  label: string;
  options: string[];
}

/** A filter on a category: `id` is the category key, `value` the chosen or typed value. */
export interface CategoryFilterToken {
  id: string;
  value: string;
  operator: LogicalFilterOperator;
}

/** iX FilterState: free-text filters (`tokens`) and category filters (`categories`). */
export interface CategoryFilterState {
  tokens: string[];
  categories: CategoryFilterToken[];
}

/** iX InputState: the text being typed and the category it is for, if one is chosen. */
export interface CategoryFilterInputState {
  token: string;
  category?: string;
}

export interface CategoryFilterProps {
  /**
   * The categories, keyed by id: users pick a category, then one of its values (or type one).
   * Without categories the filter offers `suggestions` and free text only.
   */
  categories?: Record<string, CategoryFilterCategory>;
  /** Labels for category ids that can't be picked any more but may still be in the filter state. */
  nonSelectableCategories?: Record<string, string>;
  /** Free-text suggestions not tied to a category. */
  suggestions?: string[];
  /**
   * The filters. Whenever this changes, the chips are set from it (iX filterState); the component
   * keeps working on its own in between, so pair it with `onFilterChange` to keep both in step.
   */
  filterState?: CategoryFilterState;
  /** Starting filters when `filterState` is not given. */
  defaultFilterState?: CategoryFilterState;
  /** Called whenever a filter is added, removed or cleared (iX filterChanged). */
  onFilterChange?: (state: CategoryFilterState) => void;
  /** Called when a category is picked, and with undefined when the filter is cleared (iX categoryChanged). */
  onCategoryChange?: (categoryId: string | undefined) => void;
  /** Called on every keystroke in the text field (iX inputChanged). */
  onInputChange?: (state: CategoryFilterInputState) => void;
  /** Called before the clear button empties the filter; call `preventDefault()` to keep it (iX filterCleared). */
  onFilterClear?: (event: { preventDefault: () => void }) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Shows the filters without letting users change them (iX readonly). */
  readonly?: boolean;
  /** Icon at the start of the field. Default: search. */
  icon?: IconName;
  hideIcon?: boolean;
  /** Always use this operator; the operator toggle is hidden (iX staticOperator). */
  staticOperator?: LogicalFilterOperator;
  /** Each category can be used once; used ones leave the category list (iX uniqueCategories). */
  uniqueCategories?: boolean;
  /** Heading of the category list (iX labelCategories). */
  labelCategories?: string;
  /** Heading of the suggestion list when there are no categories (iX i18nPlainText). */
  i18nPlainText?: string;
  /** Accessible name of the clear button. */
  ariaLabelResetButton?: string;
  /** Accessible name of the operator toggle. Default: "Switch to not equal" or "Switch to equal". */
  ariaLabelOperatorButton?: string;
  /** Accessible name of the text field. Default: the placeholder, or "Filter". */
  ariaLabelFilterInput?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  /** id of the text field. */
  id?: string;
  className?: string;
}

const CUSTOM = 'CW_CUSTOM_FILTER_VALUE';

interface FilterItem {
  id: string;
  value: string;
  operator: LogicalFilterOperator;
}

function itemsFromState(state: CategoryFilterState | undefined): FilterItem[] {
  if (!state) return [];
  const items: FilterItem[] = [];
  const add = (item: FilterItem) => {
    const value = item.value.trim();
    if (value && !items.some((other) => other.id === item.id && other.value === value)) items.push({ ...item, value });
  };
  for (const token of state.tokens) add({ id: CUSTOM, value: token, operator: 'Equal' });
  for (const category of state.categories) add(category);
  return items;
}

function stateFromItems(items: FilterItem[]): CategoryFilterState {
  return {
    tokens: items.filter((item) => item.id === CUSTOM).map((item) => item.value),
    categories: items.filter((item) => item.id !== CUSTOM).map((item) => ({ ...item })),
  };
}

function sameState(a: CategoryFilterState, b: CategoryFilterState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const operatorSign = (operator: LogicalFilterOperator) => (operator === 'Equal' ? '=' : '!=');

/**
 * A search field that builds filters as chips (iX category filter). Users pick a category, then
 * a value for it ("Line = Line 2"), or type free text and press Enter. The operator toggle
 * switches between = and !=. Backspace in the empty field removes the last chip.
 *
 * Keyboard: Down arrow opens the list and moves into it, Up and Down move between entries, Enter
 * picks one, Escape closes the list, Backspace in the empty field removes a chip.
 */
export function CategoryFilter({
  categories,
  nonSelectableCategories = {},
  suggestions,
  filterState,
  defaultFilterState,
  onFilterChange,
  onCategoryChange,
  onInputChange,
  onFilterClear,
  placeholder,
  disabled = false,
  readonly = false,
  icon = 'search',
  hideIcon = false,
  staticOperator,
  uniqueCategories = false,
  labelCategories = 'Categories',
  i18nPlainText = 'Filter by text',
  ariaLabelResetButton = 'Clear filter',
  ariaLabelOperatorButton,
  ariaLabelFilterInput,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  id,
  className,
}: CategoryFilterProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const listId = `${autoId}-list`;
  const headerId = `${autoId}-header`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tokenListRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const focusListOnOpen = useRef(false);

  const [items, setItems] = useState<FilterItem[]>(() => itemsFromState(filterState ?? defaultFilterState));
  const [syncedState, setSyncedState] = useState(filterState);
  if (filterState !== syncedState) {
    setSyncedState(filterState);
    if (filterState && !sameState(filterState, stateFromItems(items))) setItems(itemsFromState(filterState));
  }
  const [category, setCategory] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [operator, setOperator] = useState<LogicalFilterOperator>('Equal');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);

  const interactive = !disabled && !readonly;
  const showPopup = open && interactive;
  const floating = useFloatingPosition(showPopup, inputRef, popupRef, 'bottom-start', { offset: 2 });
  useDismiss(showPopup, [rootRef, popupRef], () => setOpen(false));

  // Keep the newest chip in view when chips wrap past the field's height.
  const itemCount = items.length;
  const previousCount = useRef(itemCount);
  useEffect(() => {
    const list = tokenListRef.current;
    if (list && itemCount > previousCount.current) list.scrollTop = list.scrollHeight;
    previousCount.current = itemCount;
  }, [itemCount]);

  const commitItems = (next: FilterItem[]) => {
    setItems(next);
    onFilterChange?.(stateFromItems(next));
  };

  const effectiveOperator = staticOperator ?? operator;

  const hasToken = (value: string) =>
    items.some((item) => item.value === value && (category !== '' ? item.id === category : item.id === CUSTOM));

  const addToken = (token: string, categoryId: string = CUSTOM) => {
    const value = token.trim();
    if (!value || hasToken(value)) return;
    commitItems([...items, { id: categoryId, value, operator: categoryId === CUSTOM ? 'Equal' : effectiveOperator }]);
    setInputValue('');
    setOperator('Equal');
    setCategory('');
  };

  const removeToken = (index: number) => {
    commitItems(items.filter((_, i) => i !== index));
  };

  const selectCategory = (categoryId: string) => {
    setCategory(categoryId);
    setInputValue('');
    inputRef.current?.focus();
    onCategoryChange?.(categoryId);
  };

  const resetFilter = (event: MouseEvent<HTMLButtonElement>) => {
    let prevented = false;
    onFilterClear?.({ preventDefault: () => (prevented = true) });
    if (prevented) return;
    event.stopPropagation();
    setOpen(false);
    commitItems([]);
    if (category) {
      setCategory('');
      onCategoryChange?.(undefined);
    }
    inputRef.current?.focus();
  };

  const matchesInput = (text: string) => !inputValue || text.toLowerCase().includes(inputValue.toLowerCase());

  const chipLabel = (item: FilterItem) => {
    if (item.id === CUSTOM) return item.value;
    const label = categories?.[item.id]?.label ?? nonSelectableCategories[item.id] ?? item.id;
    return `${label} ${operatorSign(item.operator)} ${item.value}`;
  };

  // What the list offers right now.
  type Entry = { key: string; label: string; onPick: () => void; kind: 'category' | 'value' | 'suggestion' };
  let header: string | undefined;
  let entries: Entry[] = [];
  if (categories) {
    if (category) {
      header = categories[category]?.label ?? nonSelectableCategories[category] ?? category;
      entries = (categories[category]?.options ?? [])
        .filter((value) => matchesInput(value) && !hasToken(value))
        .map((value) => ({
          key: value,
          label: `${operatorSign(effectiveOperator)} ${value}`,
          kind: 'value',
          onPick: () => {
            addToken(value, category);
            inputRef.current?.focus();
          },
        }));
    } else {
      header = labelCategories;
      entries = Object.keys(categories)
        .filter((key) => matchesInput(categories[key]!.label))
        .filter((key) => !uniqueCategories || !items.some((item) => item.id === key))
        .map((key) => ({ key, label: categories[key]!.label, kind: 'category', onPick: () => selectCategory(key) }));
    }
  } else {
    header = i18nPlainText;
    entries = (suggestions ?? [])
      .filter((value) => matchesInput(value) && !hasToken(value))
      .map((value) => ({
        key: value,
        label: value,
        kind: 'suggestion',
        onPick: () => {
          addToken(value);
          inputRef.current?.focus();
        },
      }));
  }
  const showOperator = Boolean(categories && category && !staticOperator);

  const navTargets = () => Array.from(popupRef.current?.querySelectorAll<HTMLElement>('[data-nav]') ?? []);
  const focusFirstEntry = () => {
    const targets = navTargets();
    (targets.find((el) => el.getAttribute('role') === 'option') ?? targets[0])?.focus();
  };

  useEffect(() => {
    if (showPopup && floating.positioned && focusListOnOpen.current) {
      focusListOnOpen.current = false;
      focusFirstEntry();
    }
  });

  const openList = () => {
    if (interactive) setOpen(true);
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!interactive) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!showPopup) {
          focusListOnOpen.current = true;
          openList();
        } else {
          focusFirstEntry();
        }
        break;
      case 'Backspace':
        if (event.currentTarget.value !== '') return;
        if (category) setCategory('');
        else if (items.length > 0) removeToken(items.length - 1);
        break;
      case 'Enter':
        event.preventDefault();
        addToken(inputValue, category || CUSTOM);
        break;
      default:
    }
  };

  const onPopupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const targets = navTargets();
    const index = targets.indexOf(document.activeElement as HTMLElement);
    const focusInput = () => inputRef.current?.focus();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        targets[Math.min(index + 1, targets.length - 1)]?.focus();
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (index <= 0) focusInput();
        else targets[index - 1]?.focus();
        break;
      case 'Home':
        event.preventDefault();
        targets[0]?.focus();
        break;
      case 'End':
        event.preventDefault();
        targets[targets.length - 1]?.focus();
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        focusInput();
        break;
      case 'Tab':
        event.preventDefault();
        setOpen(false);
        focusInput();
        break;
      default:
        // Typing while in the list goes on in the text field.
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== ' ') focusInput();
    }
  };

  const onEntryKeyDown = (event: KeyboardEvent<HTMLElement>, entry: Entry) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      entry.onPick();
    }
  };

  const iconColor = disabled
    ? 'var(--si-sys-color-text-disabled)'
    : readonly
      ? 'var(--si-sys-color-text-primary)'
      : 'var(--si-sys-color-text-accent)';
  const showReset = interactive && (items.length > 0 || category !== '');

  return (
    <div ref={rootRef} className={cx(styles.categoryFilter, showPopup && styles.active, className)}>
      <div
        className={cx(
          styles.inputContainer,
          disabled && styles.disabled,
          readonly && styles.readonly,
          focused && styles.focus,
          hideIcon && styles.noIcon,
        )}
        onClick={(event) => {
          if (!interactive || (event.target as Element).closest('[data-token]')) return;
          inputRef.current?.focus();
          openList();
        }}
      >
        {!hideIcon && <Icon name={icon} size="sm" className={styles.icon} style={{ color: iconColor }} />}
        <div className={styles.tokenContainer}>
          <div ref={tokenListRef} className={styles.tokenList}>
            {items.map((item, index) => (
              <span key={`${item.id}\u0000${item.value}`} className={styles.token} data-token="">
                <FilterChip
                  disabled={disabled}
                  readonly={readonly}
                  onCloseClick={() => {
                    removeToken(index);
                    inputRef.current?.focus();
                  }}
                  ariaLabelCloseIconButton={`Remove filter ${chipLabel(item)}`}
                >
                  {chipLabel(item)}
                </FilterChip>
              </span>
            ))}
            {categories && category && (
              <span className={styles.categoryPreview}>{categories[category]?.label ?? category}</span>
            )}
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              role="combobox"
              autoComplete="off"
              className={styles.textInput}
              value={inputValue}
              placeholder={readonly || disabled || category ? undefined : placeholder}
              disabled={disabled}
              readOnly={readonly}
              aria-label={ariaLabelledBy ? undefined : (ariaLabelFilterInput ?? placeholder ?? 'Filter')}
              aria-labelledby={ariaLabelledBy}
              aria-describedby={ariaDescribedBy}
              aria-expanded={showPopup}
              aria-controls={showPopup ? listId : undefined}
              aria-haspopup="listbox"
              aria-autocomplete="list"
              onChange={(event) => {
                const token = event.target.value;
                setInputValue(token);
                onInputChange?.({ token, category: category || undefined });
                openList();
              }}
              onKeyDown={onInputKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
          </div>
        </div>
        {showReset && (
          <IconButton
            icon="clear"
            label={ariaLabelResetButton}
            variant="tertiary"
            size="16"
            iconColor="--si-sys-color-text-secondary"
            noTooltip
            className={styles.resetButton}
            onClick={resetFilter}
          />
        )}
      </div>
      {showPopup && (
        <Portal>
          <div
            ref={popupRef}
            className={styles.dropdown}
            style={floating.style}
            onKeyDown={onPopupKeyDown}
          >
            {showOperator && (
              <Button
                variant="subtle-tertiary"
                className={styles.operatorButton}
                data-nav=""
                tabIndex={-1}
                aria-label={
                  ariaLabelOperatorButton ?? (operator === 'Equal' ? 'Switch to not equal' : 'Switch to equal')
                }
                onClick={(event) => {
                  event.stopPropagation();
                  setOperator(operator === 'Equal' ? 'Not equal' : 'Equal');
                }}
              >
                {operator === 'Not equal' ? '=' : '!='}
              </Button>
            )}
            {header && (
              <div id={headerId} className={styles.header}>
                {header}
              </div>
            )}
            <div role="listbox" id={listId} aria-labelledby={header ? headerId : undefined} className={styles.list}>
              {entries.map((entry) => (
                <div
                  key={entry.key}
                  role="option"
                  aria-selected={false}
                  tabIndex={-1}
                  data-nav=""
                  title={entry.kind === 'value' ? entry.key : entry.label}
                  className={cx(
                    styles.item,
                    entry.kind === 'category' && styles.categoryItem,
                    entry.kind === 'value' && styles.valueItem,
                  )}
                  onClick={entry.onPick}
                  onKeyDown={(event) => onEntryKeyDown(event, entry)}
                >
                  {entry.label}
                </div>
              ))}
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
