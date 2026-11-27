import { useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { getFocusable, lockScroll, mergeRefs } from '../utils/hooks';
import { Button } from './Button/Button';
import { Drawer } from './Drawer/Drawer';
import { Input } from './Input/Input';
import { Menu } from './Menu/Menu';
import { ConfirmDialog, Modal } from './Modal/Modal';
import { ToastProvider, useToast } from './Toast/Toast';
import { Tooltip } from './Tooltip/Tooltip';

describe('Menu', () => {
  it('opens from the keyboard, moves with arrows, runs an item and returns focus', async () => {
    const user = userEvent.setup();
    const ran: string[] = [];
    render(
      <Menu
        aria-label="Row actions"
        items={[
          { id: 'start', label: 'Start work', onSelect: () => ran.push('start') },
          { id: 'disabled', label: 'Archive', disabled: true },
          { type: 'divider', id: 'd' },
          { id: 'done', label: 'Mark as done', onSelect: () => ran.push('done') },
        ]}
        trigger={(props) => <button {...props}>Actions</button>}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Actions' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const menu = await screen.findByRole('menu', { name: 'Row actions' });
    expect(menu).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Start work' })).toHaveFocus());
    // The disabled item can be reached (WAI-ARIA menu pattern) but does nothing.
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Archive' })).toHaveFocus();
    expect(screen.getByRole('menuitem', { name: 'Archive' })).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Mark as done' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(ran).toEqual(['done']);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    render(<Menu items={[{ id: 'a', label: 'One' }]} trigger={(props) => <button {...props}>Open</button>} />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes on Tab and moves on from the trigger, either way', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button>Before</button>
        <Menu items={[{ id: 'a', label: 'One' }]} trigger={(props) => <button {...props}>Open</button>} />
        <button>After</button>
      </>,
    );
    const trigger = screen.getByRole('button', { name: 'Open' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
  });

  it('groups the items under each header, named by it', async () => {
    const user = userEvent.setup();
    render(
      <Menu
        items={[
          { id: 'refresh', label: 'Refresh' },
          { type: 'header', id: 'h-export', label: 'Export' },
          { id: 'csv', label: 'CSV' },
          { id: 'pdf', label: 'PDF' },
          { type: 'header', id: 'h-view', label: 'View' },
          { id: 'compact', label: 'Compact rows' },
        ]}
        trigger={(props) => <button {...props}>Open</button>}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const exportGroup = await screen.findByRole('group', { name: 'Export' });
    expect(within(exportGroup).getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['CSV', 'PDF']);
    expect(within(screen.getByRole('group', { name: 'View' })).getByRole('menuitem')).toHaveTextContent('Compact rows');
    // Items before the first header aren't in a group.
    expect(screen.getByRole('menuitem', { name: 'Refresh' }).closest('[role="group"]')).toBeNull();
  });
});

describe('Modal', () => {
  it('focuses the first field, closes on Escape and gives focus back', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>New work order</Button>
          <Modal open={open} onClose={() => setOpen(false)} title="New work order">
            <Input label="Title" />
          </Modal>
        </>
      );
    }
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'New work order' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'New work order' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('submits a form with Enter through onSubmit', async () => {
    const user = userEvent.setup();
    let submitted = 0;
    render(
      <Modal open onClose={() => {}} title="Rename" onSubmit={() => submitted++} footer={<Button type="submit">Save</Button>}>
        <Input label="Name" defaultValue="Line 1" />
      </Modal>,
    );
    await user.click(screen.getByRole('textbox'));
    await user.keyboard('{Enter}');
    expect(submitted).toBe(1);
  });
});

describe('Nested overlays', () => {
  it('submits only the dialog whose form was submitted', async () => {
    const user = userEvent.setup();
    const submitted: string[] = [];
    render(
      <Modal open onClose={() => {}} title="Work order" onSubmit={() => submitted.push('outer')} footer={<Button type="submit">Save order</Button>}>
        <Modal open onClose={() => {}} title="Pick asset" onSubmit={() => submitted.push('inner')} footer={<Button type="submit">Use asset</Button>}>
          <Input label="Asset" />
        </Modal>
      </Modal>,
    );
    await user.click(screen.getByRole('button', { name: 'Use asset' }));
    expect(submitted).toEqual(['inner']);
  });

  it('leaves the drawer open when a control inside already used Escape', async () => {
    const user = userEvent.setup();
    let closed = 0;
    render(
      <Drawer open onClose={() => closed++} title="Asset">
        <button
          type="button"
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.preventDefault();
          }}
        >
          Signals
        </button>
      </Drawer>,
    );
    screen.getByRole('button', { name: 'Signals' }).focus();
    await user.keyboard('{Escape}');
    expect(closed).toBe(0);
    screen.getByRole('dialog').focus();
    await user.keyboard('{Escape}');
    expect(closed).toBe(1);
  });
});

describe('ConfirmDialog', () => {
  it('calls confirm or cancel', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    render(
      <ConfirmDialog open title="Delete work order?" confirmLabel="Delete" onConfirm={() => calls.push('confirm')} onCancel={() => calls.push('cancel')}>
        WO-1042 will be removed.
      </ConfirmDialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(calls).toEqual(['cancel', 'confirm']);
  });
});

describe('Menu keyboard and sizing', () => {
  it('reaches checkbox and radio items with the arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <Menu
        aria-label="Display"
        items={[
          { id: 'kw', label: 'kW', checked: true, selection: 'radio' },
          { id: 'mw', label: 'MW', checked: false, selection: 'radio' },
          { type: 'divider', id: 'd' },
          { id: 'auto', label: 'Auto refresh', checked: true },
          { id: 'reset', label: 'Reset view' },
        ]}
        trigger={(props) => <button {...props}>Display</button>}
      />,
    );
    screen.getByRole('button', { name: 'Display' }).focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitemradio', { name: 'kW' })).toHaveFocus());
    expect(screen.getByRole('menuitemradio', { name: 'kW' })).toHaveAttribute('aria-checked', 'true');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemradio', { name: 'MW' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Auto refresh' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('menuitem', { name: 'Reset view' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('menuitemradio', { name: 'kW' })).toHaveFocus();
  });

  it('opens with ArrowUp on the last item, once the menu is placed and visible', async () => {
    const user = userEvent.setup();
    render(
      <Menu
        items={[
          { id: 'a', label: 'One' },
          { id: 'b', label: 'Two' },
        ]}
        trigger={(props) => <button {...props}>Open</button>}
      />,
    );
    screen.getByRole('button', { name: 'Open' }).focus();
    await user.keyboard('{ArrowUp}');
    const menu = await screen.findByRole('menu');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus());
    expect(menu.style.visibility).toBe('visible');
  });

  it('caps its minimum width to the viewport', async () => {
    const user = userEvent.setup();
    render(<Menu minWidth={5000} items={[{ id: 'a', label: 'One' }]} trigger={(props) => <button {...props}>Open</button>} />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const menu = await screen.findByRole('menu');
    const available = (document.documentElement.clientWidth || window.innerWidth) - 16;
    expect(menu.style.minWidth).toBe(`${available}px`);
  });
});

describe('mergeRefs', () => {
  it('returns one cleanup that runs React 19 ref cleanups and nulls the other refs', () => {
    const calls: string[] = [];
    const legacy = (node: HTMLElement | null) => {
      calls.push(node ? 'legacy:set' : 'legacy:null');
    };
    const modern = (node: HTMLElement | null) => {
      calls.push(node ? 'modern:set' : 'modern:null');
      return () => {
        calls.push('modern:cleanup');
      };
    };
    const object: { current: HTMLElement | null } = { current: null };
    const node = document.createElement('div');
    const cleanup = mergeRefs<HTMLElement>(legacy, modern, object)(node) as () => void;
    expect(object.current).toBe(node);
    expect(typeof cleanup).toBe('function');
    cleanup();
    expect(calls).toEqual(['legacy:set', 'modern:set', 'legacy:null', 'modern:cleanup']);
    expect(object.current).toBeNull();
  });

  it('is not re-attached on every render of a tooltip trigger', () => {
    let attached = 0;
    let detached = 0;
    const ref = (node: HTMLButtonElement | null) => {
      if (node) attached++;
      else detached++;
    };
    function Harness({ n }: { n: number }) {
      return (
        <Tooltip content="Refresh values">
          <button ref={ref}>Refresh {n}</button>
        </Tooltip>
      );
    }
    const { rerender, unmount } = render(<Harness n={1} />);
    rerender(<Harness n={2} />);
    rerender(<Harness n={3} />);
    expect(attached).toBe(1);
    expect(detached).toBe(0);
    unmount();
    expect(detached).toBe(1);
  });
});

describe('Scroll lock', () => {
  it('counts stacked locks and restores the original body styles after the last one', () => {
    document.body.style.overflow = 'scroll';
    const releaseDrawer = lockScroll();
    const releaseModal = lockScroll();
    expect(document.body.style.overflow).toBe('hidden');
    releaseDrawer();
    expect(document.body.style.overflow).toBe('hidden');
    // Releasing twice does nothing.
    releaseDrawer();
    expect(document.body.style.overflow).toBe('hidden');
    releaseModal();
    expect(document.body.style.overflow).toBe('scroll');
    document.body.style.overflow = '';
  });
});

describe('Focus trap', () => {
  it('skips tabindex="-1" controls', () => {
    const box = document.createElement('div');
    box.innerHTML = '<button>One</button><button tabindex="-1">Skip</button><input tabindex="-1" /><a href="#x">Link</a>';
    document.body.append(box);
    expect(getFocusable(box).map((el) => el.textContent || el.tagName)).toEqual(['One', 'Link']);
    box.remove();
  });

  it('wraps Tab and Shift+Tab inside the dialog', async () => {
    const user = userEvent.setup();
    render(
      <Modal open onClose={() => {}} title="Rename" footer={<Button>Save</Button>}>
        <input aria-label="Name" />
      </Modal>,
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    await waitFor(() => expect(name).toHaveFocus());
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('pulls focus that moves outside back into the dialog', async () => {
    render(
      <>
        <button>Page button</button>
        <Modal open onClose={() => {}} title="Rename">
          <input aria-label="Name" />
        </Modal>
      </>,
    );
    const name = screen.getByRole('textbox', { name: 'Name' });
    await waitFor(() => expect(name).toHaveFocus());
    act(() => screen.getByRole('button', { name: 'Page button', hidden: true }).focus());
    expect(name).toHaveFocus();
  });

  it('keeps focus in the topmost of a drawer and a modal and gives it back in order', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [drawer, setDrawer] = useState(false);
      const [modal, setModal] = useState(false);
      return (
        <>
          <button onClick={() => setDrawer(true)}>Open drawer</button>
          <Drawer open={drawer} onClose={() => setDrawer(false)} title="M-204">
            <button onClick={() => setModal(true)}>Open modal</button>
          </Drawer>
          <Modal open={modal} onClose={() => setModal(false)} title="Reason">
            <input aria-label="Reason" />
          </Modal>
        </>
      );
    }
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open drawer' }));
    const openModal = screen.getByRole('button', { name: 'Open modal' });
    await user.click(openModal);
    const reason = screen.getByRole('textbox', { name: 'Reason' });
    await waitFor(() => expect(reason).toHaveFocus());
    expect(document.body.style.overflow).toBe('hidden');

    // The drawer under the modal can't take focus.
    act(() => openModal.focus());
    expect(reason).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Reason' })).not.toBeInTheDocument();
    expect(openModal).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open drawer' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('lets focus into a menu opened from the dialog and into the toast region', async () => {
    const user = userEvent.setup();
    function ShowToast() {
      const toast = useToast();
      return <button onClick={() => toast.show({ title: 'Saved', duration: 0 })}>Notify</button>;
    }
    render(
      <ToastProvider>
        <Modal open onClose={() => {}} title="Order">
          <ShowToast />
          <Menu items={[{ id: 'a', label: 'Duplicate' }]} trigger={(props) => <button {...props}>More</button>} />
        </Modal>
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'More' }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Duplicate' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Notify' }));
    const close = screen.getByRole('button', { name: 'Close notification' });
    act(() => close.focus());
    expect(close).toHaveFocus();
  });
});
