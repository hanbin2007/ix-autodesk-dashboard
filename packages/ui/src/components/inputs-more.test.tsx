import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CategoryFilter } from './CategoryFilter/CategoryFilter';
import type { CategoryFilterState } from './CategoryFilter/CategoryFilter';
import { CustomField } from './CustomField/CustomField';
import { ExpandingSearch } from './ExpandingSearch/ExpandingSearch';
import { FilterChip } from './FilterChip/FilterChip';
import { Input } from './Input/Input';
import { NumberInput, parseNumber, stepNumber } from './NumberInput/NumberInput';
import { Pill } from './Pill/Pill';
import { RangeField } from './RangeField/RangeField';
import { IconToggleButton, ToggleButton } from './ToggleButton/ToggleButton';
import { Upload, fileMatchesAccept, formatFileSize } from './Upload/Upload';

describe('NumberInput', () => {
  it('steps with the stepper buttons and keeps within min and max', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberInput label="Duration (h)" defaultValue={23.5} min={0.5} max={24} step={0.5} showStepperButtons onValueChange={onValueChange} />,
    );
    const field = screen.getByRole('spinbutton', { name: 'Duration (h)' });
    await user.click(screen.getByRole('button', { name: 'Increase value' }));
    expect(field).toHaveValue(24);
    await user.click(screen.getByRole('button', { name: 'Increase value' }));
    expect(field).toHaveValue(24);
    await user.click(screen.getByRole('button', { name: 'Decrease value' }));
    expect(field).toHaveValue(23.5);
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([24, 24, 23.5]);
  });

  it('steps with the arrow keys without floating point noise', async () => {
    const user = userEvent.setup();
    render(<NumberInput label="Flow" defaultValue={0.1} step={0.2} />);
    const field = screen.getByRole('spinbutton', { name: 'Flow' });
    field.focus();
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveValue(0.3);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(field).toHaveValue(-0.1);
  });

  it('follows a controlled value', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState<number | null>(40);
      return (
        <>
          <NumberInput label="Setpoint" value={value} onValueChange={setValue} showStepperButtons />
          <button type="button" onClick={() => setValue(75)}>
            Reset
          </button>
          <output>{String(value)}</output>
        </>
      );
    }
    render(<Harness />);
    const field = screen.getByRole('spinbutton', { name: 'Setpoint' });
    await user.click(screen.getByRole('button', { name: 'Increase value' }));
    expect(screen.getByRole('status')).toHaveTextContent('41');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(field).toHaveValue(75);
    await user.clear(field);
    await user.type(field, '12');
    expect(screen.getByRole('status')).toHaveTextContent('12');
  });

  it('reports an empty field as 0, or as null with allowEmptyValueChange', async () => {
    const user = userEvent.setup();
    const zero = vi.fn();
    const empty = vi.fn();
    render(
      <>
        <NumberInput label="A" defaultValue={5} onValueChange={zero} />
        <NumberInput label="B" defaultValue={5} onValueChange={empty} allowEmptyValueChange />
      </>,
    );
    await user.clear(screen.getByRole('spinbutton', { name: 'A' }));
    await user.clear(screen.getByRole('spinbutton', { name: 'B' }));
    expect(zero).toHaveBeenLastCalledWith(0);
    expect(empty).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('spinbutton', { name: 'A' })).toHaveValue(null);
  });

  it('marks an out-of-range value invalid once left, and commits on blur', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onValidityChange = vi.fn();
    render(<NumberInput label="Speed" defaultValue={10} min={0} max={50} onCommit={onCommit} onValidityChange={onValidityChange} />);
    const field = screen.getByRole('spinbutton', { name: 'Speed' });
    await user.clear(field);
    await user.type(field, '80');
    expect(field).not.toHaveAttribute('aria-invalid');
    await user.tab();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('Enter a value from 0 to 50.');
    expect(onCommit).toHaveBeenCalledWith(80);
    expect(onValidityChange).toHaveBeenLastCalledWith(expect.objectContaining({ valid: false, rangeOverflow: true }));
  });

  it('prefers the given invalid text and hides the steppers when disabled or read-only', () => {
    render(
      <>
        <NumberInput label="Load" min={0} max={10} invalidText="Load is over the limit." showStepperButtons disabled />
        <NumberInput label="Count" showStepperButtons readonly />
      </>,
    );
    expect(screen.getByRole('spinbutton', { name: 'Load' })).toHaveAccessibleDescription('Load is over the limit.');
    expect(screen.queryByRole('button', { name: 'Increase value' })).not.toBeInTheDocument();
  });

  it('parses and steps numbers like iX', () => {
    expect(parseNumber('1E3')).toBe(1000);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(stepNumber(null, 1)).toBe(1);
    expect(stepNumber(1e-3, 1, 1e-3)).toBe(0.002);
    expect(stepNumber(9, 1, 5, 0, 10)).toBe(10);
  });
});

describe('RangeField', () => {
  it('is a group of two fields with an arrow between them', () => {
    const { container } = render(
      <RangeField aria-label="Temperature range" type="number-range">
        <NumberInput label="From" defaultValue={20} />
        <NumberInput aria-label="To" defaultValue={80} />
      </RangeField>,
    );
    const group = screen.getByRole('group', { name: 'Temperature range' });
    expect(within(group).getAllByRole('spinbutton')).toHaveLength(2);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    // The field without a label moves down by a label row to line up with its labeled partner.
    expect(screen.getByRole('spinbutton', { name: 'To' }).closest('.part')).toHaveClass('fallbackLabelMargin');
  });

  it('can hide the arrow', () => {
    const { container } = render(
      <RangeField aria-label="Shift" hideArrow>
        <Input aria-label="Start" />
        <Input aria-label="End" />
      </RangeField>,
    );
    expect(container.querySelector('.delimiter')).toBeNull();
    expect(screen.getByRole('group', { name: 'Shift' })).toHaveClass('hideArrow');
  });
});

describe('CustomField', () => {
  it('names and describes its content as a group', () => {
    render(
      <CustomField label="Alarm channels" required helperText="Pick at least one.">
        <button type="button">Email</button>
      </CustomField>,
    );
    const group = screen.getByRole('group', { name: 'Alarm channels' });
    expect(group).toHaveAccessibleDescription('Pick at least one.');
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('hands ids to a render function', () => {
    render(
      <CustomField label="Color" invalidText="Choose a color.">
        {({ labelId, messageId, invalid }) => (
          <div role="radiogroup" aria-labelledby={labelId} aria-describedby={messageId} aria-invalid={invalid} />
        )}
      </CustomField>,
    );
    const radios = screen.getByRole('radiogroup', { name: 'Color' });
    expect(radios).toHaveAccessibleDescription('Choose a color.');
    expect(radios).toHaveAttribute('aria-invalid', 'true');
  });

  it('can show its text as a tooltip and keep it for screen readers', async () => {
    const user = userEvent.setup();
    render(
      <CustomField label="Range" warningText="Wide range." showTextAsTooltip>
        <span>Content</span>
      </CustomField>,
    );
    expect(screen.getByRole('group', { name: 'Range' })).toHaveAccessibleDescription('Wide range.');
    await user.hover(screen.getByText('Content'));
    expect(await screen.findByRole('tooltip', {}, { timeout: 1500 })).toHaveTextContent('Wide range.');
  });
});

describe('Upload', () => {
  const csv = (name: string, size = 10) => new File(['x'.repeat(size)], name, { type: 'text/csv' });

  it('hands picked files to the app', async () => {
    const user = userEvent.setup();
    const onFilesChanged = vi.fn();
    const { container } = render(<Upload accept=".csv" onFilesChanged={onFilesChanged} />);
    expect(screen.getByRole('group', { name: 'Upload files' })).toHaveTextContent('+ Drag files here or…');
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, csv('shift-log.csv'));
    expect(onFilesChanged).toHaveBeenCalledWith([expect.objectContaining({ name: 'shift-log.csv' })]);
  });

  it('refuses files over the size limit and says why', async () => {
    const user = userEvent.setup();
    const onFilesChanged = vi.fn();
    const onFilesRejected = vi.fn();
    const { container } = render(
      <Upload multiple maxFileSize={1024} onFilesChanged={onFilesChanged} onFilesRejected={onFilesRejected} />,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, [csv('small.csv'), csv('large.csv', 4096)]);
    expect(onFilesChanged).toHaveBeenCalledWith([expect.objectContaining({ name: 'small.csv' })]);
    expect(onFilesRejected).toHaveBeenCalledWith([{ file: expect.objectContaining({ name: 'large.csv' }), reason: 'size' }]);
    expect(screen.getByRole('status')).toHaveTextContent('"large.csv" is larger than 1 kB.');
  });

  it('checks dropped files against accept and shows the drag state', () => {
    const onFilesChanged = vi.fn();
    const onFilesRejected = vi.fn();
    render(<Upload accept=".csv,image/*" multiple onFilesChanged={onFilesChanged} onFilesRejected={onFilesRejected} />);
    const zone = screen.getByRole('group', { name: 'Upload files' });
    const files = [csv('a.csv'), new File(['x'], 'photo.png', { type: 'image/png' }), new File(['x'], 'notes.docx')];
    const dataTransfer = {
      files,
      types: ['Files'],
      items: files.map(() => ({ kind: 'file' })),
      effectAllowed: 'all',
      dropEffect: 'none',
    };
    fireEvent.dragOver(zone, { dataTransfer });
    expect(zone).toHaveClass('fileOver');
    fireEvent.drop(zone, { dataTransfer });
    expect(zone).not.toHaveClass('fileOver');
    expect(onFilesChanged).toHaveBeenCalledWith([files[0], files[1]]);
    expect(onFilesRejected).toHaveBeenCalledWith([{ file: files[2], reason: 'type' }]);
  });

  it('shows the states the app sets', () => {
    const { rerender } = render(<Upload state="loading" />);
    expect(screen.getByRole('status')).toHaveTextContent('Checking files…');
    expect(screen.getByRole('button', { name: 'Upload file…' })).toBeDisabled();
    rerender(<Upload state="upload-failed" />);
    expect(screen.getByRole('status')).toHaveTextContent('Upload failed. Please try again.');
    rerender(<Upload state="upload-succeeded" uploadSuccessText="3 logs imported" />);
    expect(screen.getByRole('status')).toHaveTextContent('3 logs imported');
    rerender(<Upload disabled directoryUpload />);
    expect(screen.getByRole('status')).toHaveTextContent('File upload currently not possible.');
    expect(screen.getByRole('button', { name: 'Upload folder…' })).toBeDisabled();
  });

  it('formats sizes and matches accept lists', () => {
    expect(formatFileSize(10 * 1024 * 1024)).toBe('10 MB');
    expect(formatFileSize(1536)).toBe('1.5 kB');
    expect(fileMatchesAccept(new File([''], 'A.CSV'), '.csv')).toBe(true);
    expect(fileMatchesAccept(new File([''], 'a.pdf', { type: 'application/pdf' }), 'image/*')).toBe(false);
  });
});

describe('ToggleButton and IconToggleButton', () => {
  it('toggles its pressed state', async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(<ToggleButton icon="pin" onPressedChange={onPressedChange}>Pin</ToggleButton>);
    const button = screen.getByRole('button', { name: 'Pin' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(onPressedChange).toHaveBeenCalledWith(true);
  });

  it('names an icon-only toggle after its icon when it has no label, as iX does', () => {
    render(<ToggleButton icon="trend-upward" />);
    expect(screen.getByRole('button', { name: 'Trend upward' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('stays as the parent says when controlled, and can be vetoed', async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(
      <>
        <ToggleButton pressed onPressedChange={onPressedChange}>
          Show grid
        </ToggleButton>
        <IconToggleButton icon="notification" label="Mute alarms" onClick={(event) => event.preventDefault()} />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Show grid' }));
    expect(onPressedChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: 'Show grid' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Mute alarms' }));
    expect(screen.getByRole('button', { name: 'Mute alarms' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles an icon toggle button and is disabled while loading', async () => {
    const user = userEvent.setup();
    render(
      <>
        <IconToggleButton icon="pin" label="Pin card" />
        <IconToggleButton icon="refresh" label="Auto refresh" loading />
      </>,
    );
    const pin = screen.getByRole('button', { name: 'Pin card' });
    await user.click(pin);
    expect(pin).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Auto refresh' })).toBeDisabled();
  });
});

describe('FilterChip and Pill', () => {
  it('closes a filter chip, and has no close button when read-only', async () => {
    const user = userEvent.setup();
    const onCloseClick = vi.fn();
    render(
      <>
        <FilterChip onCloseClick={onCloseClick}>Line 2</FilterChip>
        <FilterChip readonly onCloseClick={onCloseClick}>
          Shift A
        </FilterChip>
      </>,
    );
    expect(screen.getByText('Line 2').closest('[title]')).toHaveAttribute('title', 'Line 2');
    await user.click(screen.getByRole('button', { name: 'Remove Line 2' }));
    expect(onCloseClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Remove Shift A' })).not.toBeInTheDocument();
  });

  it('shows a pill with custom colors, an icon name and a tooltip', async () => {
    const user = userEvent.setup();
    render(
      <Pill variant="custom" background="--si-sys-color-background-2" pillColor="#1a1a1a" icon="info" ariaLabelIcon="Note" tooltipText>
        Night shift
      </Pill>,
    );
    const text = screen.getByText('Night shift');
    const pill = text.closest('span[style]') as HTMLElement;
    expect(pill.style.backgroundColor).toBe('var(--si-sys-color-background-2)');
    expect(screen.getByText('Note')).toHaveClass('ixa-visually-hidden');
    await user.hover(pill);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Night shift');
  });
});

describe('CategoryFilter', () => {
  const categories = {
    line: { label: 'Line', options: ['Line 1', 'Line 2', 'Line 3'] },
    status: { label: 'Status', options: ['Running', 'Stopped'] },
  };

  it('adds free text on Enter and removes the last chip with Backspace', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    render(<CategoryFilter placeholder="Filter assets" suggestions={['Pump', 'Press']} onFilterChange={onFilterChange} />);
    const input = screen.getByRole('combobox', { name: 'Filter assets' });
    await user.type(input, 'valve{Enter}');
    expect(onFilterChange).toHaveBeenLastCalledWith({ tokens: ['valve'], categories: [] });
    expect(screen.getByText('valve')).toBeInTheDocument();
    expect(input).toHaveValue('');
    await user.type(input, '{Backspace}');
    expect(onFilterChange).toHaveBeenLastCalledWith({ tokens: [], categories: [] });
  });

  it('offers matching suggestions and takes one by click', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    render(<CategoryFilter suggestions={['Pump', 'Press', 'Valve']} onFilterChange={onFilterChange} />);
    await user.type(screen.getByRole('combobox'), 'p');
    const list = screen.getByRole('listbox', { name: 'Filter by text' });
    expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['Pump', 'Press']);
    await user.click(within(list).getByRole('option', { name: 'Press' }));
    expect(onFilterChange).toHaveBeenLastCalledWith({ tokens: ['Press'], categories: [] });
  });

  it('picks a category, then a value, with the operator toggle', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    const onCategoryChange = vi.fn();
    render(<CategoryFilter categories={categories} onFilterChange={onFilterChange} onCategoryChange={onCategoryChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: 'Line' }));
    expect(onCategoryChange).toHaveBeenCalledWith('line');
    expect(screen.getByRole('listbox', { name: 'Line' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Switch to not equal' }));
    await user.click(screen.getByRole('option', { name: '!= Line 2' }));
    expect(onFilterChange).toHaveBeenLastCalledWith({
      tokens: [],
      categories: [{ id: 'line', value: 'Line 2', operator: 'Not equal' }],
    });
    expect(screen.getByText('Line != Line 2')).toBeInTheDocument();
  });

  it('works from the keyboard', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    render(<CategoryFilter categories={categories} staticOperator="Equal" onFilterChange={onFilterChange} />);
    const input = screen.getByRole('combobox');
    input.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Line' })).toHaveFocus();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('button', { name: /Switch to/ })).not.toBeInTheDocument();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onFilterChange).toHaveBeenLastCalledWith({
      tokens: [],
      categories: [{ id: 'status', value: 'Stopped', operator: 'Equal' }],
    });
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it('sets chips from filterState, clears them, and can keep categories unique', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    const state: CategoryFilterState = { tokens: ['pump'], categories: [{ id: 'line', value: 'Line 1', operator: 'Equal' }] };
    render(<CategoryFilter categories={categories} filterState={state} uniqueCategories onFilterChange={onFilterChange} />);
    expect(screen.getByText('pump')).toBeInTheDocument();
    expect(screen.getByText('Line = Line 1')).toBeInTheDocument();
    await user.click(screen.getByRole('combobox'));
    expect(screen.queryByRole('option', { name: 'Line' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Status' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(onFilterChange).toHaveBeenLastCalledWith({ tokens: [], categories: [] });
    expect(screen.queryByText('pump')).not.toBeInTheDocument();
  });

  it('lets the app veto a clear, and removes a chip with its close button', async () => {
    const user = userEvent.setup();
    render(
      <CategoryFilter
        defaultFilterState={{ tokens: ['pump', 'valve'], categories: [] }}
        onFilterClear={(event) => event.preventDefault()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(screen.getByText('pump')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove filter pump' }));
    expect(screen.queryByText('pump')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('shows filters without editing when read-only', () => {
    render(<CategoryFilter readonly defaultFilterState={{ tokens: ['pump'], categories: [] }} />);
    expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveAttribute('readonly');
  });
});

describe('ExpandingSearch', () => {
  it('opens into a focused field and closes when left empty', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ExpandingSearch placeholder="Search assets" />
        <button type="button">Elsewhere</button>
      </>,
    );
    const toggle = screen.getByRole('button', { name: 'Open search' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    const field = screen.getByRole('searchbox', { name: 'Search input' });
    expect(field).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Close search' })).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.getByRole('button', { name: 'Open search' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('reports typing, clears, and stays open while it has text', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <ExpandingSearch onValueChange={onValueChange} />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Open search' }));
    await user.keyboard('pump');
    expect(onValueChange).toHaveBeenLastCalledWith('pump');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.getByRole('searchbox')).toHaveValue('pump');
    expect(screen.getByRole('button', { name: 'Close search' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('clears on Escape, then closes and returns focus to the button', async () => {
    const user = userEvent.setup();
    render(<ExpandingSearch defaultValue="valve" />);
    const field = screen.getByRole('searchbox');
    act(() => field.focus());
    await user.keyboard('{Escape}');
    expect(field).toHaveValue('');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Open search' })).toHaveFocus();
  });
});
