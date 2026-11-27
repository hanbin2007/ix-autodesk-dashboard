import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ThemeProvider, useTheme } from '../provider/ThemeProvider';
import { UIProvider } from '../provider/UIProvider';
import { Badge } from './Badge/Badge';
import { Blind } from './Blind/Blind';
import { Button } from './Button/Button';
import { Chip } from './Chip/Chip';
import { Kpi } from './Kpi/Kpi';
import { Pagination, pageItems, pageList } from './Pagination/Pagination';
import { ProgressBar } from './ProgressBar/ProgressBar';
import { Select } from './Select/Select';
import { Table } from './Table/Table';
import type { TableColumn } from './Table/Table';
import { Tabs } from './Tabs/Tabs';
import { useToast } from './Toast/Toast';
import { Toggle } from './Toggle/Toggle';

describe('Button', () => {
  it('runs its action and blocks input while loading', async () => {
    const user = userEvent.setup();
    let clicks = 0;
    const { rerender } = render(<Button onClick={() => clicks++}>Save</Button>);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(clicks).toBe(1);
    rerender(
      <Button loading onClick={() => clicks++}>
        Save
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
  });
});

describe('Kpi', () => {
  it('shows the value with its unit and colors the delta by whether up is good', () => {
    render(<Kpi label="Energy use" value={84.2} unit="MWh" decimals={1} delta={{ value: 3.1, unit: '%', period: 'vs last week', goodWhen: 'down' }} />);
    expect(screen.getByText('84.2')).toBeInTheDocument();
    expect(screen.getByText('MWh')).toBeInTheDocument();
    expect(screen.getByText('+3.1 %').parentElement?.className).toMatch(/delta-bad/);
  });

  it('names the state icon when the state is not given in words', () => {
    const { rerender } = render(<Kpi label="Inlet temperature" value={68} unit="°C" state="warning" />);
    expect(screen.getByRole('img', { name: 'Warning' })).toBeInTheDocument();
    rerender(<Kpi label="Inlet temperature" value={68} unit="°C" state="warning" stateLabel="Above 65 °C" />);
    expect(screen.queryByRole('img', { name: 'Warning' })).not.toBeInTheDocument();
    expect(screen.getByText('Above 65 °C')).toBeInTheDocument();
  });
});

describe('Badge', () => {
  it('caps counters and names status icons', () => {
    render(
      <>
        <Badge type="counter" variant="danger">
          {128}
        </Badge>
        <Badge type="status-icon" variant="critical" aria-label="Critical" />
      </>,
    );
    expect(screen.getByText('99+')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Critical' })).toBeInTheDocument();
  });
});

describe('Chip', () => {
  it('is a pressed toggle while selected', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [on, setOn] = useState(false);
      return (
        <Chip selected={on} onClick={() => setOn(!on)}>
          Critical
        </Chip>
      );
    }
    render(<Harness />);
    const chip = screen.getByRole('button', { name: 'Critical' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('ProgressBar', () => {
  it('reports its value, linear and circular', () => {
    const { rerender } = render(
      <ProgressBar label="Coolant tank" value={34} valueText status="caution" helperText="Refill soon" />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Coolant tank' });
    expect(bar).toHaveAttribute('aria-valuenow', '34');
    expect(bar).toHaveAttribute('aria-valuetext', '34 %');
    expect(screen.getByText('Refill soon')).toBeInTheDocument();
    rerender(<ProgressBar type="circular" size="lg" aria-label="OEE" value={76} valueText />);
    expect(screen.getByRole('progressbar', { name: 'OEE' })).toHaveAttribute('aria-valuenow', '76');
    expect(screen.getByText('76 %')).toBeInTheDocument();
  });
});

describe('Blind', () => {
  it('folds its content away from the header button', async () => {
    const user = userEvent.setup();
    render(
      <Blind title="Drive parameters" meta="6 values">
        <p>Rated speed</p>
      </Blind>,
    );
    const header = screen.getByRole('button', { name: /Drive parameters/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Rated speed')).toBeVisible();
    await user.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Rated speed')).not.toBeVisible();
  });
});

describe('pageList', () => {
  it('shows every page when there are few', () => {
    expect(pageList(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it('puts gaps around the current page', () => {
    expect(pageList(6, 12)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12]);
  });
  it('keeps seven slots at either end, like iX', () => {
    expect(pageList(1, 12)).toEqual([1, 2, 3, 4, 5, 'gap', 12]);
    expect(pageList(12, 12)).toEqual([1, 'gap', 8, 9, 10, 11, 12]);
  });
  it('lets the gaps jump', () => {
    expect(pageItems(6, 12).filter((item) => item.type === 'gap')).toEqual([
      { type: 'gap', direction: 'back', target: 3 },
      { type: 'gap', direction: 'forward', target: 9 },
    ]);
  });
});

describe('Pagination', () => {
  it('moves with the arrows and the gap buttons', async () => {
    const user = userEvent.setup();
    const pages: number[] = [];
    render(<Pagination page={6} pageSize={10} totalItems={120} onPageChange={(p) => pages.push(p)} />);
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await user.click(screen.getByRole('button', { name: 'Forward to page 9' }));
    expect(pages).toEqual([7, 9]);
    expect(screen.getByRole('button', { name: 'Page 6' })).toHaveAttribute('aria-current', 'page');
  });
});

interface Row {
  id: string;
  name: string;
  power: number;
}
const rows: Row[] = [
  { id: 'a', name: 'Press', power: 75 },
  { id: 'b', name: 'Conveyor', power: 6 },
  { id: 'c', name: 'Oven', power: 140 },
];
const columns: TableColumn<Row>[] = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'power', header: 'Power', numeric: true, sortValue: (r) => r.power },
];

describe('Table', () => {
  it('sorts when a header is pressed (numbers largest first)', async () => {
    const user = userEvent.setup();
    render(<Table caption="Assets" columns={columns} rows={rows} rowKey={(r) => r.id} />);
    await user.click(screen.getByRole('button', { name: /Power/ }));
    const bodyRows = screen.getAllByRole('row').slice(1);
    expect(bodyRows.map((r) => within(r).getAllByRole('cell')[0]!.textContent)).toEqual(['Oven', 'Press', 'Conveyor']);
    expect(screen.getByRole('columnheader', { name: /Power/ })).toHaveAttribute('aria-sort', 'descending');
  });

  it('selects rows and all rows on the page', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [keys, setKeys] = useState<string[]>([]);
      return (
        <>
          <Table caption="Assets" columns={columns} rows={rows} rowKey={(r) => r.id} selectable selectedKeys={keys} onSelectionChange={setKeys} />
          <output>{keys.join(',')}</output>
        </>
      );
    }
    render(<Harness />);
    await user.click(screen.getByRole('checkbox', { name: 'Select row b' }));
    expect(document.querySelector('output')?.textContent).toBe('b');
    await user.click(screen.getByRole('checkbox', { name: 'Select all rows' }));
    expect(document.querySelector('output')?.textContent?.split(',').sort()).toEqual(['a', 'b', 'c']);
  });

  it('shows the empty state', () => {
    render(<Table caption="Assets" columns={columns} rows={[]} rowKey={(r) => r.id} emptyState="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});

describe('Select', () => {
  it('opens with the keyboard and picks with Enter', async () => {
    const user = userEvent.setup();
    let picked: string | null = null;
    render(
      <Select
        label="Line"
        options={[
          { value: 'L1', label: 'Line 1' },
          { value: 'L2', label: 'Line 2' },
          { value: 'L3', label: 'Line 3', disabled: true },
        ]}
        onChange={(v) => (picked = v)}
      />,
    );
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    // The popup is positioned (and made visible) on the next animation frame.
    expect(await screen.findByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(picked).toBe('L2');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('Line 2');
  });

  it('closes on Escape without changing the value', async () => {
    const user = userEvent.setup();
    render(<Select aria-label="Line" options={[{ value: 'L1', label: 'Line 1' }]} defaultValue="L1" />);
    const trigger = screen.getByRole('combobox', { name: 'Line' });
    await user.click(trigger);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('Line 1');
  });
});

describe('Tabs', () => {
  it('moves the selection with arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <Tabs
        aria-label="Alarms"
        items={[
          { value: 'active', label: 'Active', counter: 3 },
          { value: 'done', label: 'Acknowledged' },
        ]}
      />,
    );
    await user.click(screen.getByRole('tab', { name: /Active/ }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Acknowledged' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps a tab reachable when the first or selected tab is disabled', () => {
    const { rerender } = render(
      <Tabs
        aria-label="Alarms"
        items={[
          { value: 'all', label: 'All', disabled: true },
          { value: 'active', label: 'Active' },
          { value: 'done', label: 'Done' },
        ]}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Active' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Active' })).toHaveAttribute('aria-selected', 'true');
    rerender(
      <Tabs
        aria-label="Alarms"
        value="all"
        items={[
          { value: 'all', label: 'All', disabled: true },
          { value: 'active', label: 'Active' },
        ]}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Active' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('tabindex', '-1');
    rerender(<Tabs aria-label="Alarms" value="gone" items={[{ value: 'a', label: 'A' }]} />);
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('tabindex', '0');
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<Tabs aria-label="Empty" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Toggle', () => {
  it('is a switch named by its label', async () => {
    const user = userEvent.setup();
    render(<Toggle label="Live updates" />);
    const toggle = screen.getByRole('switch', { name: 'Live updates' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });
});

describe('ThemeProvider', () => {
  it('sets data-theme and data-density on <html> and remembers them', async () => {
    const user = userEvent.setup();
    function Switcher() {
      const { setTheme, setDensity, resolvedTheme } = useTheme();
      return (
        <>
          <span>{resolvedTheme}</span>
          <button onClick={() => setTheme('light')}>Light</button>
          <button onClick={() => setDensity('compact')}>Compact</button>
        </>
      );
    }
    render(
      <ThemeProvider storageKey="test-theme">
        <Switcher />
      </ThemeProvider>,
    );
    expect(document.documentElement.dataset.theme).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Light' }));
    await user.click(screen.getByRole('button', { name: 'Compact' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.dataset.density).toBe('compact');
    expect(JSON.parse(window.localStorage.getItem('test-theme') ?? '{}')).toEqual({ theme: 'light', density: 'compact' });
  });
});

describe('Toast', () => {
  it('shows a toast with its title and message', async () => {
    const user = userEvent.setup();
    function Trigger() {
      const toast = useToast();
      return <button onClick={() => toast.show({ title: 'Saved', message: 'Work order WO-1042.', type: 'success' })}>Save</button>;
    }
    render(
      <UIProvider storageKey={false}>
        <Trigger />
      </UIProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(screen.getByText('Work order WO-1042.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close notification' }));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });
});
