import { useState } from 'react';
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../provider/ThemeProvider';
import { AppHeader } from '../shell/AppHeader';
import type { AppSwitchConfig } from '../shell/AppHeader';
import { AppShell } from '../shell/AppShell';
import { SideNav } from '../shell/SideNav';
import type { SideNavProps } from '../shell/SideNav';
import { Button } from './Button/Button';
import { InfoPage } from './InfoPage/InfoPage';
import { Menu } from './Menu/Menu';
import {
  LoadingModal,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalShell,
  showMessage,
  showModalLoading,
} from './Modal/ModalParts';
import type { MessageResult, ModalDismissReason } from './Modal/ModalParts';
import { Pane, PaneLayout } from './Pane/Pane';
import { Popover, PopoverContent, PopoverFooter, PopoverHeader } from './Popover/Popover';

/* ------------------------------------------------------------------------------------------ */
/* Popover                                                                                     */
/* ------------------------------------------------------------------------------------------ */

function ClickPopover({
  closeOnClickOutside,
  onCloseClick,
}: {
  closeOnClickOutside?: boolean;
  onCloseClick?: (event: { preventDefault: () => void }) => void;
}) {
  return (
    <>
      <button type="button">Elsewhere</button>
      <Popover
        hasSpike
        closeOnClickOutside={closeOnClickOutside}
        trigger={(props) => (
          <button type="button" {...props}>
            Pump P-101
          </button>
        )}
      >
        <PopoverHeader icon="info" onCloseClick={onCloseClick}>
          Pump P-101
        </PopoverHeader>
        <PopoverContent>Flow 42.5 m³/h</PopoverContent>
        <PopoverFooter start="Step 1 of 2">
          <Button variant="secondary">Details</Button>
          <Button>Acknowledge</Button>
        </PopoverFooter>
      </Popover>
    </>
  );
}

describe('Popover', () => {
  it('opens on click, names itself after the header, moves focus in and closes on Escape', async () => {
    const user = userEvent.setup();
    render(<ClickPopover />);
    const trigger = screen.getByRole('button', { name: 'Pump P-101' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Pump P-101' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', dialog.id);
    expect(dialog.querySelector('.spike')).not.toBeNull();
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('keeps Tab inside and closes from the header close button unless prevented', async () => {
    const user = userEvent.setup();
    let prevent = true;
    render(
      <ClickPopover
        onCloseClick={(event) => {
          if (prevent) event.preventDefault();
        }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Pump P-101' }));
    const dialog = screen.getByRole('dialog');
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await waitFor(() => expect(close).toHaveFocus());
    await user.tab();
    expect(within(dialog).getByRole('button', { name: 'Details' })).toHaveFocus();
    await user.tab();
    expect(within(dialog).getByRole('button', { name: 'Acknowledge' })).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.click(close);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    prevent = false;
    await user.click(close);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays open on an outside click unless closeOnClickOutside is set', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ClickPopover />);
    await user.click(screen.getByRole('button', { name: 'Pump P-101' }));
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    unmount();

    render(<ClickPopover closeOnClickOutside />);
    await user.click(screen.getByRole('button', { name: 'Pump P-101' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens on hover and closes after the pointer leaves', async () => {
    const user = userEvent.setup();
    const changes: boolean[] = [];
    render(
      <Popover
        triggerMode="hover"
        aria-label="Line 3 status"
        onOpenChange={(open) => changes.push(open)}
        trigger={(props) => (
          <button type="button" {...props}>
            Line 3
          </button>
        )}
      >
        <PopoverContent>Running at 94 %</PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole('button', { name: 'Line 3' });
    await user.hover(trigger);
    expect(screen.getByRole('dialog', { name: 'Line 3 status' })).toBeInTheDocument();
    // Hover popovers leave focus where it is.
    expect(trigger).not.toHaveFocus();
    await user.unhover(trigger);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes).toEqual([true, false]);
  });

  it('puts a hover popover in the Tab order right after its trigger', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Popover
          triggerMode="hover"
          aria-label="Line 3 actions"
          trigger={(props) => (
            <button type="button" {...props}>
              Line 3
            </button>
          )}
        >
          <PopoverContent>Running at 94 %</PopoverContent>
          <PopoverFooter>
            <Button variant="secondary">Pause</Button>
            <Button>Details</Button>
          </PopoverFooter>
        </Popover>
        <button type="button">After</button>
      </>,
    );
    const trigger = screen.getByRole('button', { name: 'Line 3' });
    screen.getByRole('button', { name: 'Before' }).focus();
    await user.tab();
    expect(trigger).toHaveFocus();
    const dialog = screen.getByRole('dialog', { name: 'Line 3 actions' });
    // Tab enters the popover, although it is portaled to the end of the page.
    await user.tab();
    expect(within(dialog).getByRole('button', { name: 'Pause' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(trigger).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.tab();
    await user.tab();
    expect(within(dialog).getByRole('button', { name: 'Details' })).toHaveFocus();
    // Past its last control: closed, and on to the control after the trigger.
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('follows a controlled open prop and attaches to an external anchor', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [open, setOpen] = useState(false);
      const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
      return (
        <>
          <button type="button" ref={setAnchor}>
            Valve V-12
          </button>
          <span data-testid="state">{open ? 'open' : 'closed'}</span>
          {anchor && (
            <Popover anchorRef={{ current: anchor }} open={open} onOpenChange={setOpen} aria-label="Valve details">
              <PopoverContent>Open 35 %</PopoverContent>
            </Popover>
          )}
        </>
      );
    }
    render(<Controlled />);
    const anchor = screen.getByRole('button', { name: 'Valve V-12' });
    await waitFor(() => expect(anchor).toHaveAttribute('aria-haspopup', 'dialog'));
    await user.click(anchor);
    expect(screen.getByTestId('state')).toHaveTextContent('open');
    expect(screen.getByRole('dialog', { name: 'Valve details' })).toBeInTheDocument();
    expect(anchor).toHaveAttribute('aria-expanded', 'true');
    await user.click(anchor);
    expect(screen.getByTestId('state')).toHaveTextContent('closed');
  });

  it('closes the other popover when a second one opens', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Popover aria-label="First" trigger={(props) => <button {...props}>First</button>}>
          <PopoverContent>One</PopoverContent>
        </Popover>
        <Popover aria-label="Second" trigger={(props) => <button {...props}>Second</button>}>
          <PopoverContent>Two</PopoverContent>
        </Popover>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'First' }));
    expect(screen.getByRole('dialog', { name: 'First' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Second' }));
    expect(screen.queryByRole('dialog', { name: 'First' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Second' })).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------------------------------------ */
/* Pane and PaneLayout                                                                         */
/* ------------------------------------------------------------------------------------------ */

describe('Pane', () => {
  it('collapses to a strip and expands again (uncontrolled)', async () => {
    const user = userEvent.setup();
    render(
      <div style={{ display: 'flex', height: 400 }}>
        <Pane composition="left" heading="Hierarchy" icon="tree" size="240px" defaultExpanded>
          <p>Line 3</p>
        </Pane>
      </div>,
    );
    const region = screen.getByRole('complementary', { name: 'Hierarchy' });
    const toggle = within(region).getByRole('button', { name: 'Collapse pane' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Line 3')).toBeVisible();
    const host = region.parentElement!;
    expect(host.style.width).toBe('240px');
    expect(host).toHaveClass('border-left');

    await user.click(toggle);
    const expand = within(region).getByRole('button', { name: 'Expand pane' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Line 3')).not.toBeVisible();
    expect(host.style.width).toBe('var(--ix-pane--size--collapsed)');
    // The heading turns sideways in the collapsed strip.
    expect(region.querySelector('.rotate')).not.toBeNull();

    await user.click(expand);
    expect(within(region).getByRole('button', { name: 'Collapse pane' })).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(screen.getByText('Line 3')).toBeVisible());
  });

  it('follows a controlled expanded prop and reports changes', async () => {
    const user = userEvent.setup();
    const changes: boolean[] = [];
    function Controlled() {
      const [expanded, setExpanded] = useState(false);
      return (
        <Pane
          composition="bottom"
          heading="Events"
          expanded={expanded}
          onExpandedChange={(next) => {
            changes.push(next);
            setExpanded(next);
          }}
        >
          <p>Alarm 2117</p>
        </Pane>
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Expand pane' }));
    expect(changes).toEqual([true]);
    expect(screen.getByRole('button', { name: 'Collapse pane' })).toBeInTheDocument();
  });

  it('shows a close button and disappears when collapsed with hideOnCollapse', async () => {
    const user = userEvent.setup();
    render(
      <Pane composition="right" heading="Filters" hideOnCollapse defaultExpanded>
        <p>Status</p>
      </Pane>,
    );
    const region = screen.getByRole('complementary', { name: 'Filters' });
    await user.click(within(region).getByRole('button', { name: 'Close pane' }));
    expect(region.parentElement).toHaveClass('notVisible');
  });
});

describe('PaneLayout', () => {
  function Assets({ variant }: { variant?: 'inline' | 'floating' }) {
    return (
      <div style={{ height: 600 }}>
        <PaneLayout
          variant={variant}
          left={
            <Pane heading="Hierarchy" icon="tree" size="240px" defaultExpanded>
              <p>Plant Erlangen</p>
            </Pane>
          }
          right={
            <Pane heading="Details" icon="info" size="320px" defaultExpanded={variant !== 'floating'}>
              <p>Motor M-204</p>
            </Pane>
          }
        >
          <p>Device table</p>
        </PaneLayout>
      </div>
    );
  }

  it('places inline panes left and right of the content, borders facing the content', () => {
    render(<Assets />);
    const left = screen.getByRole('complementary', { name: 'Hierarchy' }).parentElement!;
    const right = screen.getByRole('complementary', { name: 'Details' }).parentElement!;
    expect(left).toHaveClass('inline', 'border-left');
    expect(right).toHaveClass('inline', 'border-right');
    expect(left.closest('[data-slot]')).toHaveAttribute('data-slot', 'left');
    expect(right.closest('[data-slot]')).toHaveAttribute('data-slot', 'right');
    expect(right.style.width).toBe('320px');
    // iX: the full-height panes lie over the others.
    expect(left.style.zIndex).toBe('3');
    const content = screen.getByText('Device table').parentElement!;
    expect(content).toHaveClass('layoutContent');
    expect(screen.getByText('Plant Erlangen')).toBeVisible();
    expect(screen.getByText('Motor M-204')).toBeVisible();
  });

  it('lets floating panes lie over the content and collapse on Escape or a content click', async () => {
    const user = userEvent.setup();
    render(<Assets variant="floating" />);
    const right = screen.getByRole('complementary', { name: 'Details' });
    expect(right.parentElement).toHaveClass('floating');
    expect(right.closest('[data-slot]')).toHaveClass('absolute-right');
    // The content keeps a gutter for the collapsed strip.
    expect(right.closest('[data-slot]')!.parentElement).toHaveClass('paddingRight');

    await user.click(within(right).getByRole('button', { name: 'Expand pane' }));
    const collapse = within(right).getByRole('button', { name: 'Collapse pane' });
    await waitFor(() => expect(collapse).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(within(right).getByRole('button', { name: 'Expand pane' })).toBeInTheDocument();

    const left = screen.getByRole('complementary', { name: 'Hierarchy' });
    expect(within(left).getByRole('button', { name: 'Collapse pane' })).toBeInTheDocument();
    await user.click(screen.getByText('Device table'));
    expect(within(left).getByRole('button', { name: 'Expand pane' })).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------------------------------------ */
/* ModalShell, parts and helpers                                                               */
/* ------------------------------------------------------------------------------------------ */

describe('ModalShell', () => {
  function Harness({ beforeDismiss }: { beforeDismiss?: (reason: ModalDismissReason) => boolean }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Acknowledge alarm
        </button>
        <span data-testid="reason">{reason}</span>
        <ModalShell
          open={open}
          size="480"
          beforeDismiss={beforeDismiss}
          onClose={(why) => {
            setReason(why);
            setOpen(false);
          }}
        >
          <ModalHeader icon="alarm" iconColor="--si-sys-color-text-danger">
            Acknowledge alarm
          </ModalHeader>
          <ModalContent>
            <label>
              Comment <input />
            </label>
          </ModalContent>
          <ModalFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button>Acknowledge</Button>
          </ModalFooter>
        </ModalShell>
      </>
    );
  }

  it('is named by its header, focuses the content, indents for the icon and closes from the header', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Acknowledge alarm' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Acknowledge alarm' });
    expect(dialog).toHaveClass('size-480');
    expect(screen.getByRole('textbox', { name: 'Comment' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Comment' }).closest('.content')).toHaveClass('withIcon');
    await user.click(within(dialog).getByRole('button', { name: 'Close modal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('reason')).toHaveTextContent('close-button');
    expect(opener).toHaveFocus();
  });

  it('dismisses on Escape, ignores the backdrop by default and respects beforeDismiss', async () => {
    const user = userEvent.setup();
    let allow = false;
    render(<Harness beforeDismiss={() => allow} />);
    await user.click(screen.getByRole('button', { name: 'Acknowledge alarm' }));
    const backdrop = screen.getByRole('dialog').parentElement!;
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    allow = true;
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('reason')).toHaveTextContent('escape');
  });

  it('keeps a loading modal open on Escape and announces its text', async () => {
    const user = userEvent.setup();
    render(<LoadingModal open message="Exporting 1,240 events" />);
    const dialog = screen.getByRole('dialog', { name: 'Exporting 1,240 events' });
    expect(within(dialog).getByRole('status')).toHaveTextContent('Exporting 1,240 events');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('showMessage and showModalLoading', () => {
  it('resolves with the button the user pressed', async () => {
    const user = userEvent.setup();
    let answer: Promise<MessageResult> | undefined;
    await act(async () => {
      answer = showMessage.warning('Stop line 3?', 'Running orders will pause.', 'Stop line', 'Cancel', 'stop');
    });
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop line 3?' });
    expect(dialog).toHaveAccessibleDescription('Running orders will pause.');
    // The safe choice gets focus first.
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Stop line' }));
    await expect(answer).resolves.toEqual({ type: 'close', actionId: 'okay', payload: 'stop' });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('resolves as dismissed on Escape', async () => {
    const user = userEvent.setup();
    let answer: Promise<MessageResult> | undefined;
    await act(async () => {
      answer = showMessage({
        messageTitle: 'Delete view?',
        message: 'The view "Night shift" will be deleted.',
        actions: [
          { id: 'cancel', text: 'Cancel', type: 'cancel' },
          { id: 'delete', text: 'Delete', type: 'okay' },
        ],
      });
    });
    await screen.findByRole('alertdialog', { name: 'Delete view?' });
    await user.keyboard('{Escape}');
    await expect(answer).resolves.toEqual({ type: 'dismiss' });
  });

  it('updates and finishes a loading modal', async () => {
    vi.useFakeTimers();
    try {
      let handle: ReturnType<typeof showModalLoading> | undefined;
      await act(async () => {
        handle = showModalLoading('Connecting to Line 3');
      });
      expect(screen.getByRole('status')).toHaveTextContent('Connecting to Line 3');
      await act(async () => handle!.update('Loading 3 of 12 devices'));
      expect(screen.getByRole('status')).toHaveTextContent('Loading 3 of 12 devices');
      await act(async () => handle!.finish('Done'));
      expect(screen.getByRole('status')).toHaveTextContent('Done');
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

/* ------------------------------------------------------------------------------------------ */
/* InfoPage                                                                                    */
/* ------------------------------------------------------------------------------------------ */

describe('InfoPage', () => {
  it('shows the title, description and actions', () => {
    render(
      <InfoPage
        titleText="Line 3 is offline"
        description="The gateway stopped sending data at 14:32."
        actions={<Button>Reconnect</Button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Line 3 is offline' })).toBeInTheDocument();
    expect(screen.getByText('The gateway stopped sending data at 14:32.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reconnect' })).toBeInTheDocument();
  });

  it('can replace the icon with an image and use a lower heading level', () => {
    render(<InfoPage titleText="No access" headingLevel={2} image={<img src="lock.svg" alt="Locked" />} />);
    expect(screen.getByRole('heading', { level: 2, name: 'No access' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Locked' })).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------------------------------------ */
/* Menu quick actions                                                                          */
/* ------------------------------------------------------------------------------------------ */

describe('Menu quick actions', () => {
  it('shows a row of icon buttons above the items, reached with the arrow keys', async () => {
    const user = userEvent.setup();
    const ran: string[] = [];
    render(
      <Menu
        aria-label="Device actions"
        quickActions={[
          { id: 'rename', label: 'Rename', icon: 'pen', onSelect: () => ran.push('rename') },
          { id: 'copy', label: 'Duplicate', icon: 'copy', onSelect: () => ran.push('copy') },
          { id: 'pin', label: 'Pin', icon: 'pin', onSelect: () => ran.push('pin') },
        ]}
        items={[
          { id: 'details', label: 'Show details', icon: 'eye', onSelect: () => ran.push('details') },
          { id: 'plan', label: 'Plan maintenance', icon: 'maintenance' },
        ]}
        trigger={(props) => <button {...props}>Actions</button>}
      />,
    );
    screen.getByRole('button', { name: 'Actions' }).focus();
    await user.keyboard('{ArrowDown}');
    const menu = await screen.findByRole('menu', { name: 'Device actions' });
    const row = within(menu).getByRole('group', { name: 'Quick actions' });
    expect(within(row).getAllByRole('menuitem')).toHaveLength(3);
    // Focus starts on the first item; the row sits above it.
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: 'Show details' })).toHaveFocus());
    await user.keyboard('{ArrowUp}');
    expect(within(row).getByRole('menuitem', { name: 'Pin' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(within(row).getByRole('menuitem', { name: 'Duplicate' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(ran).toEqual(['copy']);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

/* ------------------------------------------------------------------------------------------ */
/* SideNav panel tabs and about news, AppHeader app switch                                     */
/* ------------------------------------------------------------------------------------------ */

function Shell({ nav, header }: { nav?: Partial<SideNavProps>; header?: ReactNode }) {
  return (
    <ThemeProvider storageKey={false}>
      <AppShell
        forceBreakpoint="lg"
        header={header ?? <AppHeader appName="Plant operations" />}
        nav={
          <SideNav
            sections={[{ id: 'main', items: [{ id: 'overview', label: 'Overview', icon: 'dashboard', href: '/' }] }]}
            isActive={() => false}
            {...nav}
          />
        }
      >
        <p>Page content</p>
      </AppShell>
    </ThemeProvider>
  );
}

describe('SideNav settings and about tabs', () => {
  it('shows panel items as tabs and reports tab changes', async () => {
    const user = userEvent.setup();
    const changes: string[] = [];
    render(
      <Shell
        nav={{
          settings: {
            items: [
              { label: 'General', tabKey: 'general', content: <p>Units: metric</p> },
              { label: 'Notifications', tabKey: 'notifications', content: <p>Email alerts</p> },
            ],
            onTabChange: (key) => changes.push(key),
          },
        }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const panel = screen.getByRole('dialog', { name: 'Settings' });
    const tabs = within(panel).getByRole('tablist', { name: 'Settings' });
    expect(within(tabs).getByRole('tab', { name: 'General' })).toHaveAttribute('aria-selected', 'true');
    expect(within(panel).getByText('Units: metric')).toBeInTheDocument();
    await user.click(within(tabs).getByRole('tab', { name: 'Notifications' }));
    expect(within(panel).getByText('Email alerts')).toBeInTheDocument();
    expect(within(panel).queryByText('Units: metric')).not.toBeInTheDocument();
    expect(changes).toEqual(['notifications']);
  });

  it('shows the about news until closed, and its button opens the About panel on a tab', async () => {
    const user = userEvent.setup();
    const closed = vi.fn();
    const { unmount } = render(
      <Shell
        nav={{
          about: { items: [{ label: 'Version', content: <p>Version 2.4.0</p> }] },
          aboutNews: { title: 'Release 2.4', content: 'Shift reports are new.', onClose: closed },
        }}
      />,
    );
    const news = screen.getByRole('complementary', { name: 'Release 2.4' });
    expect(news).toHaveTextContent('Shift reports are new.');
    await user.click(within(news).getByRole('button', { name: 'Close news' }));
    expect(screen.queryByRole('complementary', { name: 'Release 2.4' })).not.toBeInTheDocument();
    expect(closed).toHaveBeenCalledTimes(1);
    unmount();

    render(
      <Shell
        nav={{
          about: {
            items: [
              { label: 'Version', tabKey: 'version', content: <p>Version 2.4.0</p> },
              { label: 'Release notes', tabKey: 'notes', content: <p>Shift reports</p> },
            ],
          },
          aboutNews: { title: 'Release 2.4', content: 'Shift reports are new.', aboutTabKey: 'notes' },
        }}
      />,
    );
    const second = screen.getByRole('complementary', { name: 'Release 2.4' });
    await user.click(within(second).getByRole('button', { name: 'Show more' }));
    const about = screen.getByRole('dialog', { name: 'About & legal information' });
    expect(within(about).getByRole('tab', { name: 'Release notes' })).toHaveAttribute('aria-selected', 'true');
    expect(within(about).getByText('Shift reports')).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Release 2.4' })).not.toBeInTheDocument();
  });
});

describe('AppHeader app switch', () => {
  const config: AppSwitchConfig = {
    currentAppId: 'ops',
    apps: [
      { id: 'ops', name: 'Plant operations', description: 'Lines, alarms and KPIs', icon: 'plant', url: '/', target: '_self' },
      { id: 'energy', name: 'Energy manager', description: 'Consumption per site', icon: 'electrical-energy', url: 'https://energy.example.com' },
    ],
  };

  it('opens the application switch modal with the current app selected', async () => {
    const user = userEvent.setup();
    const onAppSwitch = vi.fn();
    render(<Shell header={<AppHeader appName="Plant operations" appSwitch={config} onAppSwitch={onAppSwitch} />} />);
    const button = screen.getByRole('button', { name: 'Switch application' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    await user.click(button);
    expect(onAppSwitch).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog', { name: 'Switch to application' });
    const current = within(dialog).getByRole('link', { name: /Plant operations/ });
    expect(current).toHaveAttribute('aria-current', 'true');
    expect(current).toHaveAttribute('target', '_self');
    const energy = within(dialog).getByRole('link', { name: /Energy manager/ });
    expect(energy).toHaveAttribute('target', '_blank');
    expect(energy).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(energy).getByRole('img', { name: 'Opens in a new window' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a loading line while there are no apps', async () => {
    const user = userEvent.setup();
    render(<Shell header={<AppHeader appName="Plant operations" appSwitch={{ apps: [] }} />} />);
    await user.click(screen.getByRole('button', { name: 'Switch application' }));
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent(
      'Loading available applications...',
    );
  });
});
