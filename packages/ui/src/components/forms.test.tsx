import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Checkbox, CheckboxGroup } from './Checkbox/Checkbox';
import { Input, SearchInput, Textarea } from './Input/Input';
import { Radio, RadioGroup } from './Radio/Radio';
import { SegmentedControl } from './SegmentedControl/SegmentedControl';
import { MultiSelect, Select } from './Select/Select';
import { Slider } from './Slider/Slider';
import { Toggle } from './Toggle/Toggle';

const lines = [
  { value: 'L1', label: 'Line 1' },
  { value: 'L2', label: 'Line 2' },
  { value: 'L3', label: 'Line 3' },
];

describe('Input', () => {
  it('links the label and the validation message', () => {
    render(<Input label="Title" required invalidText="Enter a title." />);
    const input = screen.getByRole('textbox', { name: 'Title' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a title.');
  });

  it('counts characters when there is a maxLength', async () => {
    const user = userEvent.setup();
    render(<Input label="Code" maxLength={10} defaultValue="ab" />);
    expect(screen.getByText('2/10')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Code' }), 'cde');
    expect(screen.getByText('5/10')).toBeInTheDocument();
  });

  it('counts a controlled textarea from its value', () => {
    render(<Textarea label="Notes" maxLength={500} value="Coolant low" onChange={() => {}} />);
    expect(screen.getByText('11/500')).toBeInTheDocument();
  });

  it('clears a search with its named button', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [q, setQ] = useState('pump');
      return <SearchInput aria-label="Search assets" value={q} onValueChange={setQ} />;
    }
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('searchbox', { name: 'Search assets' })).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });
});

describe('Select clear button', () => {
  it('is a named, tabbable button in the field that clears and returns focus', async () => {
    const user = userEvent.setup();
    let last: string | null | undefined;
    render(<Select label="Line" options={lines} defaultValue="L2" clearable onChange={(v) => (last = v)} />);
    const combobox = screen.getByRole('combobox', { name: 'Line' });
    expect(combobox).toHaveTextContent('Line 2');

    await user.click(document.body);
    await user.tab();
    expect(combobox).toHaveFocus();
    await user.tab();
    const clear = screen.getByRole('button', { name: 'Clear selection' });
    expect(clear).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(last).toBeNull();
    expect(combobox).toHaveFocus();
    expect(combobox).toHaveTextContent('Select an option');
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('is not offered without clearable or without a value', () => {
    const { rerender } = render(<Select aria-label="Line" options={lines} defaultValue="L1" />);
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
    rerender(<Select aria-label="Line" options={lines} value={null} clearable />);
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
  });

  it('keeps Delete on the closed field as a shortcut', async () => {
    const user = userEvent.setup();
    let last: string | null | undefined;
    render(<Select aria-label="Line" options={lines} defaultValue="L1" clearable onChange={(v) => (last = v)} />);
    screen.getByRole('combobox', { name: 'Line' }).focus();
    await user.keyboard('{Delete}');
    expect(last).toBeNull();
  });

  it('does not open when read-only', async () => {
    const user = userEvent.setup();
    render(<Select aria-label="Line" options={lines} defaultValue="L1" readOnly clearable />);
    const combobox = screen.getByRole('combobox', { name: 'Line' });
    await user.click(combobox);
    combobox.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
  });
});

describe('MultiSelect', () => {
  function Harness({ initial = [] as string[] }) {
    const [value, setValue] = useState<string[]>(initial);
    return (
      <>
        <MultiSelect label="Lines" allLabel="All lines" options={lines} value={value} onChange={setValue} />
        <output data-testid="value">{value.join(',')}</output>
      </>
    );
  }

  it('shows the all label when nothing is chosen', () => {
    render(<Harness />);
    expect(screen.getByRole('combobox', { name: 'Lines' })).toHaveTextContent('All lines');
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
  });

  it('toggles options with the keyboard and keeps the list open', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole('combobox', { name: 'Lines' }).focus();
    await user.keyboard('{ArrowDown}');
    const list = await screen.findByRole('listbox');
    expect(list).toHaveAttribute('aria-multiselectable', 'true');
    await user.keyboard('{Enter}{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.getByTestId('value')).toHaveTextContent('L1,L3');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(within(list).getByRole('option', { name: 'Line 3' })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('shows the choice as chips and names it on the combobox', () => {
    const { container } = render(<Harness initial={['L1', 'L2']} />);
    expect(screen.getByRole('combobox', { name: 'Lines' })).toHaveTextContent('Line 1, Line 2');
    const chips = container.querySelectorAll('[data-chip]');
    expect(Array.from(chips).some((chip) => chip.textContent === 'Line 1')).toBe(true);
  });

  it('removes one value from its chip and all values with the clear button', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['L1', 'L2', 'L3']} />);
    // Chip remove buttons are pointer shortcuts: hidden from assistive tech, out of the tab order.
    const remove = screen.getAllByRole('button', { name: 'Remove Line 2', hidden: true })[0]!;
    expect(remove).toHaveAttribute('tabindex', '-1');
    await user.click(remove);
    expect(screen.getByTestId('value')).toHaveTextContent('L1,L3');
    expect(screen.getByRole('combobox', { name: 'Lines' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(screen.getByTestId('value')).toHaveTextContent('');
    expect(screen.getByRole('combobox', { name: 'Lines' })).toHaveTextContent('All lines');
  });

  it('can hide the clear button', () => {
    render(<MultiSelect aria-label="Lines" options={lines} defaultValue={['L1']} clearable={false} />);
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
  });
});

describe('Checkbox', () => {
  it('reports the mixed state and toggles', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [checked, setChecked] = useState(false);
      return <Checkbox label="All alarms" checked={checked} indeterminate={!checked} onChange={() => setChecked(!checked)} />;
    }
    render(<Harness />);
    const box = screen.getByRole('checkbox', { name: 'All alarms' });
    expect(box).toHaveAttribute('aria-checked', 'mixed');
    expect((box as HTMLInputElement).indeterminate).toBe(true);
    await user.click(screen.getByText('All alarms'));
    expect(box).toBeChecked();
    expect(box).not.toHaveAttribute('aria-checked');
  });

  it('groups boxes under a legend and passes the invalid state on', () => {
    render(
      <CheckboxGroup label="Safety checks" invalidText="Confirm every check.">
        <Checkbox label="Lockout applied" />
        <Checkbox label="Area cleared" />
      </CheckboxGroup>,
    );
    const group = screen.getByRole('group', { name: 'Safety checks' });
    expect(group).toHaveAccessibleDescription('Confirm every check.');
    expect(within(group).getByRole('checkbox', { name: 'Area cleared' })).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('RadioGroup', () => {
  it('is a radiogroup named by its label', async () => {
    const user = userEvent.setup();
    let picked = '';
    render(
      <RadioGroup label="Shift" defaultValue="a" onChange={(v) => (picked = v)} invalidText="Pick a shift." required>
        <Radio value="a" label="Early" />
        <Radio value="b" label="Late" />
      </RadioGroup>,
    );
    const group = screen.getByRole('radiogroup', { name: 'Shift' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAccessibleDescription('Pick a shift.');
    await user.click(screen.getByRole('radio', { name: 'Late' }));
    expect(picked).toBe('b');
    expect(screen.getByRole('radio', { name: 'Late' })).toBeChecked();
  });
});

describe('Toggle', () => {
  it('shows the state text and leaves a mixed state when clicked', async () => {
    const user = userEvent.setup();
    let last: boolean | undefined;
    render(<Toggle label="All notifications" indeterminate onChange={(v) => (last = v)} />);
    // A switch can't be mixed in ARIA, so the mixed state is a mixed checkbox.
    const toggle = screen.getByRole('checkbox', { name: 'All notifications' });
    expect(toggle).toHaveAttribute('aria-checked', 'mixed');
    await user.click(toggle);
    expect(last).toBe(true);
  });

  it('can be switched from its label', async () => {
    const user = userEvent.setup();
    render(<Toggle label="Live updates" textOn="Running" textOff="Paused" />);
    await user.click(screen.getByText('Live updates'));
    expect(screen.getByRole('switch', { name: 'Live updates' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Slider', () => {
  it('reads out the formatted value and shows it by the label', () => {
    function Harness() {
      const [v, setV] = useState(40);
      return <Slider label="Load" min={0} max={100} step={5} value={v} onChange={setV} formatValue={(n) => `${n} %`} />;
    }
    render(<Harness />);
    const slider = screen.getByRole('slider', { name: /Load/ });
    expect(slider).toHaveAttribute('aria-valuetext', '40 %');
    fireEvent.change(slider, { target: { value: '55' } });
    expect(slider).toHaveAttribute('aria-valuetext', '55 %');
    expect(document.querySelector('output')).toHaveTextContent('55 %');
  });

  it('marks values on the track', () => {
    const { container } = render(<Slider label="Load" marker={[0, 50, 100, 150]} defaultValue={60} />);
    // 150 is outside the range and is skipped.
    expect(container.querySelectorAll('[class*="tick"]:not([class*="ticks"])')).toHaveLength(3);
  });
});

describe('SegmentedControl', () => {
  it('moves the choice with arrow keys and keeps one tab stop', async () => {
    const user = userEvent.setup();
    let last = '';
    render(
      <SegmentedControl
        aria-label="Time range"
        defaultValue="7d"
        onChange={(v) => (last = v)}
        options={[
          { value: '24h', label: '24 h' },
          { value: '7d', label: '7 d' },
          { value: '30d', label: '30 d', disabled: true },
        ]}
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Time range' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    await user.click(document.body);
    await user.tab();
    expect(radios[1]).toHaveFocus();
    // The disabled 30 d is skipped.
    await user.keyboard('{ArrowRight}');
    expect(last).toBe('24h');
    expect(radios[0]).toHaveFocus();
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
  });

  it('names icon-only buttons by their label', () => {
    render(
      <SegmentedControl
        aria-label="View"
        size="sm"
        options={[
          { value: 'chart', label: 'Chart', icon: 'linechart', iconOnly: true },
          { value: 'table', label: 'Table', icon: 'table', iconOnly: true },
        ]}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Table' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('radio', { name: 'Chart' })).toHaveAttribute('aria-checked', 'true');
  });
});
