import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Breadcrumb } from './Breadcrumb/Breadcrumb';
import { CardList } from './CardList/CardList';
import { FlipTile, FlipTileContent } from './FlipTile/FlipTile';
import { Group, GroupContextMenu, GroupItem } from './Group/Group';
import { List, ListItem, ListItemSeparator } from './List/List';
import type { ListItemOrderChange } from './List/List';
import { Tile } from './Tile/Tile';
import { Tree } from './Tree/Tree';
import type { TreeModel, TreeNode } from './Tree/Tree';
import { WorkflowStep, WorkflowSteps } from './WorkflowSteps/WorkflowSteps';

const plant: TreeNode[] = [
  {
    id: 'erl',
    label: 'Erlangen plant',
    children: [
      { id: 'l1', label: 'Line 1', children: [{ id: 'm104', label: 'Motor M-104' }] },
      { id: 'l2', label: 'Line 2', children: [{ id: 'd07', label: 'Drive D-07' }] },
      { id: 'l3', label: 'Line 3', disabled: true, children: [{ id: 'm204', label: 'Motor M-204' }] },
    ],
  },
  { id: 'store', label: 'Spare parts store' },
];

const row = (name: string) => screen.getByRole('treeitem', { name: new RegExp(`^${name}`) });

describe('Tree', () => {
  it('opens and closes nodes with the chevron and reports it', async () => {
    const user = userEvent.setup();
    const toggled: Array<[string, boolean]> = [];
    render(<Tree items={plant} aria-label="Plant" onNodeToggle={(id, open) => toggled.push([id, open])} />);
    expect(screen.getByRole('tree', { name: 'Plant' })).toBeInTheDocument();
    expect(screen.queryByText('Line 1')).not.toBeInTheDocument();
    const erl = row('Erlangen plant');
    expect(erl).toHaveAttribute('aria-expanded', 'false');
    await user.click(within(erl).getByRole('button', { name: 'Expand tree item' }));
    expect(erl).toHaveAttribute('aria-expanded', 'true');
    expect(row('Line 1')).toHaveAttribute('aria-level', '2');
    expect(row('Line 2')).toHaveAttribute('aria-posinset', '2');
    expect(row('Line 2')).toHaveAttribute('aria-setsize', '3');
    await user.click(within(erl).getByRole('button', { name: 'Collapse tree item' }));
    expect(screen.queryByText('Line 1')).not.toBeInTheDocument();
    expect(toggled).toEqual([
      ['erl', true],
      ['erl', false],
    ]);
  });

  it('selects one node on click and keeps one tab stop', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    const onNodeClick = vi.fn();
    render(
      <Tree
        items={plant}
        defaultExpandedIds={['erl']}
        onSelectedChange={onSelectedChange}
        onNodeClick={onNodeClick}
      />,
    );
    expect(row('Erlangen plant')).toHaveAttribute('tabindex', '0');
    expect(row('Line 1')).toHaveAttribute('tabindex', '-1');
    await user.click(screen.getByText('Line 2'));
    expect(row('Line 2')).toHaveAttribute('aria-selected', 'true');
    expect(row('Erlangen plant')).toHaveAttribute('aria-selected', 'false');
    expect(onSelectedChange).toHaveBeenLastCalledWith('l2');
    expect(onNodeClick).toHaveBeenLastCalledWith('l2', expect.objectContaining({ id: 'l2', level: 1, label: 'Line 2' }));
    expect(row('Line 2')).toHaveAttribute('tabindex', '0');
  });

  it('follows the WAI-ARIA tree keys', async () => {
    const user = userEvent.setup();
    render(<Tree items={plant} />);
    row('Erlangen plant').focus();
    await user.keyboard('{ArrowRight}');
    expect(row('Erlangen plant')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Erlangen plant')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(row('Line 1')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(row('Line 3')).toHaveFocus();
    // Disabled: focusable, but it neither opens nor gets selected.
    await user.keyboard('{ArrowRight}{Enter}');
    expect(row('Line 3')).toHaveAttribute('aria-expanded', 'false');
    expect(row('Line 3')).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{ArrowLeft}');
    expect(row('Erlangen plant')).toHaveFocus();
    await user.keyboard('{End}');
    expect(row('Spare parts store')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(row('Erlangen plant')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(row('Erlangen plant')).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard(' ');
    expect(row('Erlangen plant')).toHaveAttribute('aria-selected', 'true');
  });

  it('jumps by typed text and opens all siblings with *', async () => {
    const user = userEvent.setup();
    render(<Tree items={plant} defaultExpandedIds={['erl']} />);
    row('Erlangen plant').focus();
    await user.keyboard('sp');
    expect(row('Spare parts store')).toHaveFocus();
    await user.keyboard('{Home}{ArrowDown}*');
    expect(row('Line 1')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Line 2')).toHaveAttribute('aria-expanded', 'true');
    // The disabled line stays closed.
    expect(row('Line 3')).toHaveAttribute('aria-expanded', 'false');
  });

  it('takes the iX flat model and toggles on item click', async () => {
    const user = userEvent.setup();
    const model: TreeModel<{ name: string }> = {
      root: { id: 'root', data: { name: '' }, hasChildren: true, children: ['erl'] },
      erl: { id: 'erl', data: { name: 'Erlangen plant' }, hasChildren: true, children: ['L1'] },
      L1: { id: 'L1', data: { name: 'Line 1' }, hasChildren: false, children: [] },
    };
    render(<Tree model={model} toggleOnItemClick />);
    await user.click(screen.getByText('Erlangen plant'));
    expect(row('Erlangen plant')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Erlangen plant')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Line 1')).toBeInTheDocument();
  });

  it('renders custom item content', () => {
    render(
      <Tree
        items={plant}
        renderItem={(node, state) => (
          <span>
            {node.label} {state.selected ? '(selected)' : ''}
          </span>
        )}
        defaultSelectedId="erl"
      />,
    );
    expect(screen.getByText(/Erlangen plant \(selected\)/)).toBeInTheDocument();
  });

  it('keeps the focus in the tree when a controlled expandedIds hides the focused row', () => {
    const { rerender } = render(<Tree items={plant} expandedIds={['erl', 'l1']} />);
    row('Motor M-104').focus();
    expect(row('Motor M-104')).toHaveFocus();
    // The app collapses Line 1 by itself, not through the chevron or the keyboard.
    rerender(<Tree items={plant} expandedIds={['erl']} />);
    expect(screen.queryByText('Motor M-104')).not.toBeInTheDocument();
    expect(row('Line 1')).toHaveFocus();
    expect(row('Line 1')).toHaveAttribute('tabindex', '0');
    // Two levels at once: the nearest ancestor still shown takes it.
    rerender(<Tree items={plant} expandedIds={['erl', 'l1']} />);
    row('Motor M-104').focus();
    rerender(<Tree items={plant} expandedIds={[]} />);
    expect(row('Erlangen plant')).toHaveFocus();
  });

  it('moves only the tab stop when the hidden row did not have the focus', () => {
    const { rerender } = render(
      <>
        <button type="button">Elsewhere</button>
        <Tree items={plant} expandedIds={['erl', 'l1']} />
      </>,
    );
    row('Motor M-104').focus();
    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    rerender(
      <>
        <button type="button">Elsewhere</button>
        <Tree items={plant} expandedIds={['erl']} />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
    expect(row('Line 1')).toHaveAttribute('tabindex', '0');
  });

  describe('with thousands of nodes', () => {
    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
    });

    it('renders only the rows in view', async () => {
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 320 });
      const many: TreeNode[] = Array.from({ length: 3000 }, (_, i) => ({ id: `n${i}`, label: `Sensor ${i}` }));
      render(<Tree items={many} />);
      const rows = screen.getAllByRole('treeitem');
      expect(rows.length).toBeGreaterThan(5);
      expect(rows.length).toBeLessThan(60);
      // The keyboard still reaches the last node: its row is rendered on demand.
      const user = userEvent.setup();
      rows[0].focus();
      await user.keyboard('{End}');
      expect(screen.getByRole('treeitem', { name: 'Sensor 2999' })).toHaveFocus();
    });
  });
});

describe('Group', () => {
  it('selects items, clears a pressed item and reports the index', async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    render(
      <Group header="Signals" subHeader="3 signals" defaultExpanded onIndexChange={onIndexChange}>
        <GroupItem icon="gauge" text="Speed" secondaryText="1,480 rpm" />
        <GroupItem icon="electrical-energy" text="Current" secondaryText="18.2 A" />
      </Group>,
    );
    const speed = screen.getByRole('button', { name: /Speed/ });
    expect(speed).toHaveAttribute('aria-pressed', 'false');
    await user.click(speed);
    expect(speed).toHaveAttribute('aria-pressed', 'true');
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
    await user.click(speed);
    expect(speed).toHaveAttribute('aria-pressed', 'false');
    expect(onIndexChange).toHaveBeenLastCalledWith(null);
  });

  it('selects the header, expands, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    render(
      <Group header="Signals" onSelectedChange={onSelectedChange}>
        <GroupItem text="Speed" />
      </Group>,
    );
    const select = screen.getByRole('button', { name: 'Signals', pressed: false });
    await user.click(select);
    expect(onSelectedChange).toHaveBeenLastCalledWith(true);
    const expand = screen.getByRole('button', { name: 'Signals', expanded: false });
    expect(screen.queryByRole('button', { name: 'Speed' })).not.toBeInTheDocument();
    await user.click(expand);
    expect(expand).toHaveAttribute('aria-expanded', 'true');
    screen.getByRole('button', { name: 'Speed' }).focus();
    await user.keyboard('{Escape}');
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(expand).toHaveFocus();
  });

  it('toggles from the header when header selection is suppressed, and has a context menu', async () => {
    const user = userEvent.setup();
    const ran: string[] = [];
    render(
      <Group
        header="Signals"
        suppressHeaderSelection
        contextMenu={[{ id: 'add', label: 'Add signal', onSelect: () => ran.push('add') }]}
        contextMenuLabel="Signal actions"
        footer="Updated 10:42"
      >
        <GroupItem text="Speed" />
      </Group>,
    );
    expect(screen.queryByRole('button', { pressed: false, name: 'Signals' })).not.toBeInTheDocument();
    await user.click(screen.getByText('Signals'));
    expect(screen.getByRole('button', { name: 'Speed' })).toBeInTheDocument();
    expect(screen.getByText('Updated 10:42')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Signal actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Add signal' }));
    expect(ran).toEqual(['add']);
  });

  it('renders a standalone context menu row', () => {
    render(<GroupContextMenu items={[{ id: 'x', label: 'Export signals' }]} label="Signal actions" />);
    expect(screen.getByRole('button', { name: 'Signal actions' })).toHaveAttribute('aria-haspopup', 'menu');
  });
});

describe('List', () => {
  it('activates items, keeps actions separate and moves with the arrow keys', async () => {
    const user = userEvent.setup();
    const clicked: string[] = [];
    const downloaded: string[] = [];
    render(
      <List aria-label="Documents" variant="ghost" itemGap="none" active>
        <ListItem
          label="Operating manual"
          description="PDF · 2.4 MB"
          icon="pdf-document"
          onItemClick={() => clicked.push('manual')}
          action={<button onClick={() => downloaded.push('manual')}>Download operating manual</button>}
        />
        <ListItem label="Wiring diagram" description="PDF · 860 KB" icon="pdf-document" />
        <ListItemSeparator />
        <ListItem label="Service log" disabled />
        <ListItem label="Spare parts" />
      </List>,
    );
    expect(screen.getByRole('list', { name: 'Documents' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    const manual = screen.getByRole('button', { name: 'Operating manual' });
    expect(manual).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: 'Wiring diagram' })).toHaveAttribute('tabindex', '-1');
    await user.click(manual);
    expect(clicked).toEqual(['manual']);
    await user.click(screen.getByRole('button', { name: 'Download operating manual' }));
    expect(downloaded).toEqual(['manual']);
    expect(clicked).toEqual(['manual']);

    manual.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: 'Wiring diagram' })).toHaveFocus();
    // The disabled item is skipped.
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: 'Spare parts' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(manual).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Download operating manual' })).toHaveFocus();
  });

  it('selects with checkboxes, controlled or not', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    render(
      <List checkbox>
        <ListItem label="Stop the line" ariaLabelCheckbox="Plan stop the line" onSelectedChange={onSelectedChange} />
        <ListItem label="Replace bearing" ariaLabelCheckbox="Plan replace bearing" selected />
      </List>,
    );
    const first = screen.getByRole('checkbox', { name: 'Plan stop the line' });
    await user.click(first);
    expect(first).toBeChecked();
    expect(onSelectedChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('checkbox', { name: 'Plan replace bearing' })).toBeChecked();
  });

  it('reorders with the keyboard and follows the app order afterwards', async () => {
    const user = userEvent.setup();
    const changes: ListItemOrderChange[] = [];
    function Steps() {
      const [steps, setSteps] = useState(['Lockout', 'Remove guard', 'Replace bearing']);
      return (
        <List
          draggable
          onItemOrderChange={(change) => {
            changes.push(change);
            setSteps((prev) => {
              const next = prev.slice();
              const [moved] = next.splice(change.oldIndex, 1);
              next.splice(change.newIndex, 0, moved);
              return next;
            });
          }}
        >
          {steps.map((step) => (
            <ListItem key={step} label={step} ariaLabelDragGripper={`Reorder ${step}`} />
          ))}
        </List>
      );
    }
    render(<Steps />);
    const labels = () => screen.getAllByRole('listitem').map((item) => item.getAttribute('data-ixa-label'));
    screen.getByRole('button', { name: 'Reorder Lockout' }).focus();
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Reorder Lockout' })).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{ArrowDown}');
    expect(labels()).toEqual(['Remove guard', 'Lockout', 'Replace bearing']);
    expect(screen.getByRole('button', { name: 'Reorder Lockout' })).toHaveFocus();
    await user.keyboard(' ');
    expect(changes).toEqual([{ key: 'Lockout', oldIndex: 0, newIndex: 1 }]);
    expect(labels()).toEqual(['Remove guard', 'Lockout', 'Replace bearing']);

    // Escape puts it back.
    await user.keyboard(' {ArrowDown}');
    expect(labels()).toEqual(['Remove guard', 'Replace bearing', 'Lockout']);
    await user.keyboard('{Escape}');
    expect(labels()).toEqual(['Remove guard', 'Lockout', 'Replace bearing']);
    expect(changes).toHaveLength(1);
  });

  it('hands list defaults to items that set nothing', () => {
    render(
      <List variant="outline" divider>
        <ListItem label="Outline" />
        <ListItem label="Ghost" variant="ghost" />
      </List>,
    );
    const [outline, ghost] = screen.getAllByRole('listitem');
    expect(outline.className).toContain('outline');
    expect(ghost.className).toContain('ghost');
    expect(ghost.className).toContain('divider');
  });

  it('lets a nested list drag its own items without the outer list starting a drag', () => {
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    const outerChanges = vi.fn();
    const innerChanges = vi.fn();
    try {
      render(
        <List draggable aria-label="Stations" onItemOrderChange={outerChanges}>
          <ListItem key="a" label="Station A" ariaLabelDragGripper="Reorder Station A" />
          <ListItem
            key="b"
            label="Station B"
            ariaLabelDragGripper="Reorder Station B"
            action={
              <List draggable aria-label="Tasks" onItemOrderChange={innerChanges}>
                <ListItem key="t1" label="Task 1" ariaLabelDragGripper="Reorder Task 1" />
                <ListItem key="t2" label="Task 2" ariaLabelDragGripper="Reorder Task 2" />
              </List>
            }
          />
        </List>,
      );
      const task = screen.getByRole('button', { name: 'Reorder Task 1' });
      fireEvent.pointerDown(task, { button: 0, pointerId: 1, clientY: 10 });
      expect(errors).toEqual([]);
      // The inner list lifted its item; the outer list did not lift anything.
      expect(task).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: 'Reorder Station A' })).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByRole('button', { name: 'Reorder Station B' })).toHaveAttribute('aria-pressed', 'false');
      fireEvent.pointerUp(task, { button: 0, pointerId: 1, clientY: 10 });
      expect(task).toHaveAttribute('aria-pressed', 'false');
      expect(errors).toEqual([]);
      expect(outerChanges).not.toHaveBeenCalled();
      expect(innerChanges).not.toHaveBeenCalled();

      // The outer list still drags its own rows.
      const station = screen.getByRole('button', { name: 'Reorder Station A' });
      fireEvent.pointerDown(station, { button: 0, pointerId: 2, clientY: 10 });
      expect(station).toHaveAttribute('aria-pressed', 'true');
      fireEvent.pointerCancel(station, { pointerId: 2 });
      expect(station).toHaveAttribute('aria-pressed', 'false');
    } finally {
      window.removeEventListener('error', onError);
    }
  });
});

describe('CardList', () => {
  const cards = Array.from({ length: 5 }, (_, i) => <article key={i}>Line {i + 1}</article>);

  it('shows the first cards, then all of them', async () => {
    const user = userEvent.setup();
    render(
      <CardList label="Lines" maxVisibleCards={3}>
        {cards}
      </CardList>,
    );
    expect(screen.getByText('Line 3')).toBeVisible();
    expect(screen.getByText('Line 4')).not.toBeVisible();
    const more = screen.getByRole('button', { name: 'There are more cards available (2)' });
    await user.click(screen.getByRole('button', { name: 'Show all (5)' }));
    expect(screen.getByText('Line 5')).toBeVisible();
    expect(more).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.getByText('Line 5')).not.toBeVisible();
    await user.click(screen.getByRole('button', { name: 'There are more cards available (2)' }));
    expect(screen.getByText('Line 4')).toBeVisible();
  });

  it('collapses and lets the app take over "Show all"', async () => {
    const user = userEvent.setup();
    const onCollapseChange = vi.fn();
    render(
      <CardList label="Lines" onCollapseChange={onCollapseChange} onShowAllClick={(event) => event.preventDefault()} maxVisibleCards={3}>
        {cards}
      </CardList>,
    );
    await user.click(screen.getByRole('button', { name: 'Collapse card list' }));
    expect(onCollapseChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('button', { name: 'Expand card list' })).toHaveAttribute('aria-expanded', 'false');
    await user.click(screen.getByRole('button', { name: 'Show all (5)' }));
    expect(screen.getByRole('button', { name: 'Show all (5)' })).toBeInTheDocument();
  });
});

describe('WorkflowSteps', () => {
  it('marks the current step and selects clickable steps', async () => {
    const user = userEvent.setup();
    const onStepSelected = vi.fn();
    render(
      <WorkflowSteps clickable defaultSelectedIndex={1} onStepSelected={onStepSelected}>
        <WorkflowStep status="done">Asset</WorkflowStep>
        <WorkflowStep>Schedule</WorkflowStep>
        <WorkflowStep status="warning">Details</WorkflowStep>
        <WorkflowStep disabled>Work steps</WorkflowStep>
      </WorkflowSteps>,
    );
    const schedule = screen.getByRole('button', { name: /Schedule/ });
    expect(schedule).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('img', { name: 'Done' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Warning' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Details/ }));
    expect(onStepSelected).toHaveBeenLastCalledWith(2);
    expect(screen.getByRole('button', { name: /Details/ })).toHaveAttribute('aria-current', 'step');
    screen.getByRole('button', { name: /Asset/ }).focus();
    await user.keyboard('{Enter}');
    expect(onStepSelected).toHaveBeenLastCalledWith(0);
    await user.click(screen.getByRole('button', { name: /Work steps/ }));
    expect(onStepSelected).toHaveBeenCalledTimes(2);
  });

  it('is a plain list when not clickable', () => {
    render(
      <WorkflowSteps vertical selectedIndex={0}>
        <WorkflowStep status="success">Requested</WorkflowStep>
        <WorkflowStep>Done</WorkflowStep>
      </WorkflowSteps>,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('Tile', () => {
  it('shows header, subheader, value and footer', () => {
    render(
      <Tile header="Throughput" subheader="parts per hour" footer="Plan 1,300" size="big">
        1,240
      </Tile>,
    );
    expect(screen.getByText('Throughput')).toBeInTheDocument();
    expect(screen.getByText('parts per hour')).toBeInTheDocument();
    expect(screen.getByText('1,240').className).toContain('content');
    expect(screen.getByText('Plan 1,300').className).toContain('hasContent');
  });
});

describe('FlipTile', () => {
  it('turns to the next side and wraps around', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <FlipTile header="Inlet temperature" footer="Updated 10:42" onToggle={onToggle} ariaLabelEyeIconButton="Show more temperature values">
        <FlipTileContent>68 °C</FlipTileContent>
        <FlipTileContent>Lowest today 61 °C</FlipTileContent>
      </FlipTile>,
    );
    expect(screen.getByText('68 °C')).toBeVisible();
    expect(screen.getByText('Lowest today 61 °C')).not.toBeVisible();
    const eye = screen.getByRole('button', { name: 'Show more temperature values' });
    await user.click(eye);
    expect(onToggle).toHaveBeenLastCalledWith(1);
    expect(screen.getByText('Lowest today 61 °C')).toBeVisible();
    expect(screen.getByText('68 °C')).not.toBeVisible();
    await user.click(eye);
    expect(onToggle).toHaveBeenLastCalledWith(0);
    expect(screen.getByText('68 °C')).toBeVisible();
  });

  it('follows a controlled index', () => {
    const { rerender } = render(
      <FlipTile index={0}>
        <FlipTileContent>Front</FlipTileContent>
        <FlipTileContent>Back</FlipTileContent>
      </FlipTile>,
    );
    expect(screen.getByText('Back')).not.toBeVisible();
    act(() => {
      rerender(
        <FlipTile index={1}>
          <FlipTileContent>Front</FlipTileContent>
          <FlipTileContent>Back</FlipTileContent>
        </FlipTile>,
      );
    });
    expect(screen.getByText('Back')).toBeVisible();
  });
});

describe('Breadcrumb', () => {
  const trail = [
    { label: 'Erlangen plant', href: '/', breadcrumbKey: 'plant' },
    { label: 'Hall 2', breadcrumbKey: 'hall' },
    { label: 'Line 3', breadcrumbKey: 'line' },
    { label: 'Motor M-204', breadcrumbKey: 'motor' },
  ];

  it('keeps the plain trail working', () => {
    render(<Breadcrumb items={trail} />);
    expect(screen.getByRole('link', { name: 'Erlangen plant' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Motor M-204').closest('[aria-current]')).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('folds early items into a menu', async () => {
    const user = userEvent.setup();
    const onItemClick = vi.fn();
    render(<Breadcrumb items={trail} visibleItemCount={2} onItemClick={onItemClick} />);
    expect(screen.queryByText('Hall 2')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Line 3' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show previous breadcrumb items' }));
    expect(await screen.findByRole('menuitem', { name: 'Erlangen plant' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Hall 2' }));
    expect(onItemClick).toHaveBeenLastCalledWith(trail[1], 1);
    await user.click(screen.getByRole('button', { name: 'Line 3' }));
    expect(onItemClick).toHaveBeenLastCalledWith(trail[2], 2);
  });

  it('lists next items from the current page', async () => {
    const user = userEvent.setup();
    const onNextClick = vi.fn();
    const next = [{ label: 'Bearing' }, { label: 'Coupling' }];
    render(<Breadcrumb items={trail.slice(0, 2)} nextItems={next} onNextClick={onNextClick} />);
    const current = screen.getByRole('button', { name: 'Hall 2: Show next breadcrumb items' });
    expect(current).toHaveAttribute('aria-current', 'page');
    await user.click(current);
    await user.click(await screen.findByRole('menuitem', { name: 'Coupling' }));
    expect(onNextClick).toHaveBeenLastCalledWith(next[1], 1);
  });
});

describe('Group with other children', () => {
  it('counts only GroupItem children', () => {
    render(
      <Group header="Signals" defaultExpanded defaultIndex={1}>
        <GroupContextMenu items={[]} label="Signal actions" />
        <GroupItem text="Speed" />
        <GroupItem text="Current" />
      </Group>,
    );
    expect(screen.getByRole('button', { name: 'Current' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Speed' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Speed' }), { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Speed' })).not.toBeInTheDocument();
  });
});
