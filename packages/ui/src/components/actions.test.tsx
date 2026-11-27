import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Button } from './Button/Button';
import { LinkButton } from './Button/LinkButton';
import { IconButton } from './IconButton/IconButton';
import { DropdownButton, SplitButton } from './Menu/Menu';
import { MessageBar } from './MessageBar/MessageBar';
import { Spinner } from './Spinner/Spinner';
import { ToastProvider, useToast } from './Toast/Toast';
import type { ToastOptions } from './Toast/Toast';

describe('Button', () => {
  it('shows a pressed toggle state', () => {
    render(<Button pressed>Pin</Button>);
    expect(screen.getByRole('button', { name: 'Pin' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps an icon-only button named', () => {
    render(<Button variant="secondary" icon="refresh" aria-label="Refresh" />);
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });
});

describe('IconButton', () => {
  it('accepts iX sizes and the older names, and toggles', () => {
    render(
      <>
        <IconButton icon="search" label="Search" size="lg" />
        <IconButton icon="search" label="Search small" size="16" />
        <IconButton icon="pin" label="Pin card" pressed variant="subtle" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search small' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pin card' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('is disabled while loading', () => {
    render(<IconButton icon="refresh" label="Refreshing" loading />);
    expect(screen.getByRole('button', { name: 'Refreshing' })).toBeDisabled();
  });
});

describe('LinkButton', () => {
  it('renders a link, and no href when disabled', () => {
    render(
      <>
        <LinkButton href="https://example.com" icon="external">
          Docs
        </LinkButton>
        <LinkButton href="/alarms" icon="internal" disabled>
          Alarms
        </LinkButton>
      </>,
    );
    const docs = screen.getByRole('link', { name: 'Docs' });
    expect(docs).toHaveAttribute('href', 'https://example.com');
    expect(docs).toHaveAttribute('target', '_blank');
    const alarms = screen.getByRole('link', { name: 'Alarms' });
    expect(alarms).not.toHaveAttribute('href');
    expect(alarms).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('DropdownButton and SplitButton', () => {
  it('opens its menu and reports the expanded state', async () => {
    const user = userEvent.setup();
    const ran: string[] = [];
    render(<DropdownButton items={[{ id: 'csv', label: 'CSV', onSelect: () => ran.push('csv') }]}>Export</DropdownButton>);
    const trigger = screen.getByRole('button', { name: 'Export' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(await screen.findByRole('menuitem', { name: 'CSV' }));
    expect(ran).toEqual(['csv']);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders an icon-only dropdown button with its name', async () => {
    const user = userEvent.setup();
    render(<DropdownButton icon="more-menu" aria-label="More actions" items={[{ id: 'a', label: 'Archive' }]} />);
    await user.click(screen.getByRole('button', { name: 'More actions' }));
    expect(await screen.findByRole('menu', { name: 'More actions' })).toBeInTheDocument();
  });

  it('runs the main action or one from its menu', async () => {
    const user = userEvent.setup();
    const ran: string[] = [];
    render(
      <SplitButton icon="export" onClick={() => ran.push('main')} splitLabel="More export options" items={[{ id: 'pdf', label: 'PDF', onSelect: () => ran.push('pdf') }]}>
        Export
      </SplitButton>,
    );
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await user.click(screen.getByRole('button', { name: 'More export options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'PDF' }));
    expect(ran).toEqual(['main', 'pdf']);
  });
});

describe('Spinner', () => {
  it('is announced only with a label', () => {
    const { container } = render(
      <>
        <Spinner size="lg" label="Loading page" />
        <Spinner size="xxs" />
      </>,
    );
    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument();
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1);
  });
});

describe('Toast', () => {
  function Trigger(options: ToastOptions) {
    const toast = useToast();
    return <button onClick={() => toast.show(options)}>Show</button>;
  }

  it('closes on its own after its duration', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger title="Exported" type="success" duration={40} />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Show' }));
    // The toast is a named group; its text is also announced once through a hidden live region.
    expect(screen.getByRole('group', { name: 'Exported' })).toBeInTheDocument();
    expect(screen.getByText('Exported', { selector: '[aria-live="polite"] > p' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Exported' })).not.toBeInTheDocument(), { timeout: 2000 });
  });

  it('announces every toast of a batch, each in its own live region by urgency', async () => {
    const user = userEvent.setup();
    function Burst() {
      const toast = useToast();
      return (
        <button
          onClick={() => {
            toast.show({ title: 'Spindle overheating', type: 'danger', duration: 0 });
            toast.show({ title: 'Service due', duration: 0 });
            toast.show({ title: 'Service due', duration: 0 });
          }}
        >
          Burst
        </button>
      );
    }
    render(
      <ToastProvider>
        <Burst />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Burst' }));
    expect(screen.getAllByText('Spindle overheating', { selector: '[aria-live="assertive"] > p' })).toHaveLength(1);
    // The same text twice is announced twice.
    expect(screen.getAllByText('Service due', { selector: '[aria-live="polite"] > p' })).toHaveLength(2);
  });

  it('runs its action and closes', async () => {
    const user = userEvent.setup();
    let undone = 0;
    render(
      <ToastProvider>
        <Trigger title="Deleted" duration={0} action={{ label: 'Undo', onClick: () => undone++ }} />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Show' }));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undone).toBe(1);
    expect(screen.queryByRole('group', { name: 'Deleted' })).not.toBeInTheDocument();
  });
});

describe('MessageBar', () => {
  it('announces urgent types as alerts and closes', async () => {
    const user = userEvent.setup();
    let closed = 0;
    render(
      <MessageBar type="danger" title="Weld cell B stopped" onClose={() => closed++}>
        Fault 2117.
      </MessageBar>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Weld cell B stopped');
    await user.click(screen.getByRole('button', { name: 'Close message' }));
    expect(closed).toBe(1);
  });
});
