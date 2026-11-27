import { useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LinkContext } from '../provider/LinkContext';
import type { LinkProps } from '../provider/LinkContext';
import { ThemeProvider } from '../provider/ThemeProvider';
import { AppHeader } from './AppHeader';
import { AppShell } from './AppShell';
import type { ShellBreakpoint } from './AppShell';
import { FilterBar, PageHeader, Section } from './PageHeader';
import { SideNav } from './SideNav';
import type { NavItem, NavSection, SideNavProps } from './SideNav';

/** jsdom cannot navigate: links only report the click. */
function TestLink({ onClick, ...props }: LinkProps) {
  return (
    <a
      {...props}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        onClick?.(event);
      }}
    />
  );
}

const sections: NavSection[] = [
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: 'dashboard', href: '/' },
      { id: 'alarms', label: 'Alarms', icon: 'alarm-bell', href: '/alarms', badge: 3, badgeVariant: 'danger' },
      {
        id: 'lines',
        label: 'Lines',
        icon: 'plant',
        notifications: 1,
        children: [
          { id: 'line-1', label: 'Line 1', href: '/lines/1' },
          { id: 'line-2', label: 'Line 2', href: '/lines/2', notifications: 1 },
        ],
      },
    ],
  },
];

const footerItems: NavItem[] = [{ id: 'help', label: 'Help', icon: 'question', href: '/help' }];

interface FrameProps {
  breakpoint?: ShellBreakpoint;
  path?: string;
  nav?: Partial<SideNavProps>;
  header?: ReactNode;
  locationKey?: string;
  children?: ReactNode;
}

function Frame({ breakpoint = 'lg', path = '/', nav, header, locationKey, children = <p>Page content</p> }: FrameProps) {
  return (
    <ThemeProvider storageKey={false}>
      <LinkContext.Provider value={TestLink}>
        <AppShell
          forceBreakpoint={breakpoint}
          locationKey={locationKey}
          header={
            header ?? (
              <AppHeader appName="Plant operations" context="Erlangen" actions={<button type="button">Alerts</button>}>
                <input aria-label="Search assets" />
              </AppHeader>
            )
          }
          nav={<SideNav sections={sections} footerItems={footerItems} isActive={(href) => href === path} {...nav} />}
        >
          {children}
        </AppShell>
      </LinkContext.Provider>
    </ThemeProvider>
  );
}

const nav = () => screen.getByRole('navigation', { name: 'Main' });

describe('AppShell', () => {
  it('renders the iX frame: skip link, banner, menu landmark and main region', async () => {
    const user = userEvent.setup();
    render(<Frame />);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(nav()).toBeInTheDocument();
    const main = screen.getByRole('main');
    await user.click(screen.getByRole('link', { name: 'Skip to main content' }));
    expect(main).toHaveFocus();
  });

  it('starts collapsed on large screens and expands from the toggle at the top, remembering it', async () => {
    const user = userEvent.setup();
    render(<Frame />);
    const toggle = within(nav()).getByRole('button', { name: 'Expand navigation' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(nav()).not.toHaveClass('expanded');
    await user.click(toggle);
    expect(within(nav()).getByRole('button', { name: 'Collapse navigation' })).toHaveAttribute('aria-expanded', 'true');
    expect(nav()).toHaveClass('expanded');
    expect(window.localStorage.getItem('ixa-ui-nav')).toBe('expanded');
  });

  it('opens expanded with startExpanded on large screens', () => {
    render(<Frame nav={{ startExpanded: true }} />);
    expect(nav()).toHaveClass('expanded');
  });

  it('follows a controlled expanded prop and reports changes', async () => {
    const user = userEvent.setup();
    const changes: boolean[] = [];
    function Controlled() {
      const [expanded, setExpanded] = useState(true);
      return (
        <Frame
          nav={{
            expanded,
            onExpandedChange: (next) => {
              changes.push(next);
              setExpanded(next);
            },
          }}
        />
      );
    }
    render(<Controlled />);
    expect(nav()).toHaveClass('expanded');
    await user.click(within(nav()).getByRole('button', { name: 'Collapse navigation' }));
    expect(nav()).not.toHaveClass('expanded');
    expect(changes.at(-1)).toBe(false);
  });

  it('floats the expanded menu on medium screens and closes it on a content click', async () => {
    const user = userEvent.setup();
    render(<Frame breakpoint="md" />);
    await user.click(within(nav()).getByRole('button', { name: 'Expand navigation' }));
    expect(nav()).toHaveClass('expanded');
    await user.click(screen.getByText('Page content'));
    expect(nav()).not.toHaveClass('expanded');
  });

  it('closes an unpinned menu when the route changes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Frame breakpoint="md" locationKey="/" />);
    await user.click(within(nav()).getByRole('button', { name: 'Expand navigation' }));
    expect(nav()).toHaveClass('expanded');
    rerender(<Frame breakpoint="md" locationKey="/alarms" />);
    expect(nav()).not.toHaveClass('expanded');
  });
});

describe('SideNav', () => {
  it('marks the current page and names items with their notification count', () => {
    render(<Frame path="/" />);
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Alarms, 3' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('list', { name: 'Operations' })).toBeInTheDocument();
  });

  it('shows a tooltip on collapsed items', async () => {
    const user = userEvent.setup();
    render(<Frame />);
    await user.hover(screen.getByRole('link', { name: 'Overview' }));
    expect(await screen.findByRole('tooltip', {}, { timeout: 2000 })).toHaveTextContent('Overview');
  });

  it('moves between items with the arrow keys, Home and End', async () => {
    const user = userEvent.setup();
    render(<Frame nav={{ startExpanded: true }} />);
    const overview = screen.getByRole('link', { name: 'Overview' });
    act(() => overview.focus());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('link', { name: 'Alarms, 3' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('link', { name: 'Help' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(overview).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('link', { name: 'Help' })).toHaveFocus();
  });

  it('opens a category inline on the expanded menu', async () => {
    const user = userEvent.setup();
    render(<Frame nav={{ startExpanded: true }} />);
    const category = screen.getByRole('button', { name: 'Lines, 1' });
    expect(category).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Line 1' })).not.toBeInTheDocument();
    await user.click(category);
    expect(category).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('list', { name: 'Lines' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Line 2, 1' })).toBeInTheDocument();
    await user.click(category);
    expect(screen.queryByRole('link', { name: 'Line 1' })).not.toBeInTheDocument();
  });

  it('opens the category of the current page by itself', () => {
    render(<Frame path="/lines/1" nav={{ startExpanded: true }} />);
    expect(screen.getByRole('button', { name: 'Lines, 1' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Line 1' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens a category as a dropdown on the collapsed menu, from the keyboard', async () => {
    const user = userEvent.setup();
    render(<Frame />);
    const category = screen.getByRole('button', { name: 'Lines, 1' });
    act(() => category.focus());
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu', { name: 'Lines' });
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: 'Line 1' })).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(within(menu).getByRole('menuitem', { name: 'Line 2, 1' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(category).toHaveFocus();
  });

  it('shows the avatar with its dropdown and log out', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    const onProfile = vi.fn();
    render(
      <Frame
        nav={{
          startExpanded: true,
          avatar: {
            name: 'Sam Lee',
            extra: 'Shift lead',
            items: [{ id: 'profile', label: 'Profile', icon: 'user', onSelect: onProfile }],
            onLogout,
          },
        }}
      />,
    );
    const button = screen.getByRole('button', { name: /Sam Lee/ });
    expect(button).toHaveTextContent('Shift lead');
    await user.click(button);
    const menu = await screen.findByRole('menu', { name: 'Sam Lee' });
    expect(within(menu).getByRole('menuitem', { name: 'Profile' })).toBeInTheDocument();
    await user.click(within(menu).getByRole('menuitem', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens the settings panel over the content and gives focus back on close', async () => {
    const user = userEvent.setup();
    render(<Frame nav={{ settings: { content: <p>Color scheme</p> } }} />);
    const settings = screen.getByRole('button', { name: 'Settings' });
    expect(settings).toHaveAttribute('aria-haspopup', 'dialog');
    await user.click(settings);
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveTextContent('Color scheme');
    expect(settings).toHaveAttribute('aria-expanded', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(settings).toHaveFocus();
  });

  it('lets the settings panel fade out after closing, with focus back at once', () => {
    // jsdom loads no stylesheet: give the overlay iX's medium time to see the fade-out.
    vi.useFakeTimers();
    document.documentElement.style.setProperty('--theme-medium-time', '300ms');
    try {
      render(<Frame nav={{ settings: { content: <p>Color scheme</p> } }} />);
      const settings = screen.getByRole('button', { name: 'Settings' });
      fireEvent.click(settings);
      const dialog = screen.getByRole('dialog', { name: 'Settings' });
      expect(dialog).not.toHaveClass('overlayExiting');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
      expect(settings).toHaveFocus();
      expect(settings).toHaveAttribute('aria-expanded', 'false');
      expect(dialog).toHaveClass('overlayExiting');
      expect(dialog).toHaveAttribute('inert');
      act(() => vi.advanceTimersByTime(299));
      expect(dialog).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(dialog).not.toBeInTheDocument();
    } finally {
      document.documentElement.style.removeProperty('--theme-medium-time');
      vi.useRealTimers();
    }
  });

  it('fades a category in and out when it is toggled, not when it opens by itself', () => {
    vi.useFakeTimers();
    document.documentElement.style.setProperty('--ix-menu-category-items--transition-duration', '150ms');
    try {
      render(<Frame path="/lines/1" nav={{ startExpanded: true }} />);
      const category = screen.getByRole('button', { name: 'Lines, 1' });
      const items = screen.getByRole('list', { name: 'Lines' });
      expect(items).not.toHaveClass('categoryItemsIn');
      fireEvent.click(category);
      // iX keeps the items (and the open chevron) until the fade-out ends.
      expect(category).toHaveAttribute('aria-expanded', 'false');
      expect(items).toHaveClass('categoryItemsOut');
      expect(items).toHaveAttribute('inert');
      act(() => vi.advanceTimersByTime(150));
      expect(items).not.toBeInTheDocument();
      fireEvent.click(category);
      expect(screen.getByRole('list', { name: 'Lines' })).toHaveClass('categoryItemsIn');
      act(() => vi.advanceTimersByTime(150));
      expect(screen.getByRole('list', { name: 'Lines' })).not.toHaveClass('categoryItemsIn');
    } finally {
      document.documentElement.style.removeProperty('--ix-menu-category-items--transition-duration');
      vi.useRealTimers();
    }
  });

  it('switches the color scheme from the toggle-theme item', async () => {
    const user = userEvent.setup();
    render(<Frame nav={{ enableToggleTheme: true }} />);
    const toggle = screen.getByRole('button', { name: 'Toggle theme' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('hides behind the header menu button on small screens and opens as an overlay', async () => {
    const user = userEvent.setup();
    render(<Frame breakpoint="sm" />);
    expect(within(nav()).queryByRole('button', { name: 'Expand navigation' })).not.toBeInTheDocument();
    expect(nav()).toHaveAttribute('inert');
    const burger = screen.getByRole('button', { name: 'Open navigation' });
    expect(burger).toHaveAttribute('aria-expanded', 'false');
    expect(burger).toHaveAttribute('aria-controls', nav().id);
    await user.click(burger);
    expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true');
    expect(nav()).not.toHaveAttribute('inert');
    // Choosing an item closes it (iX).
    await user.click(screen.getByRole('link', { name: 'Alarms, 3' }));
    expect(nav()).toHaveAttribute('inert');
  });

  it('closes the small-screen overlay on Escape and returns focus to the menu button', async () => {
    const user = userEvent.setup();
    render(<Frame breakpoint="sm" />);
    await user.click(screen.getByRole('button', { name: 'Open navigation' }));
    act(() => screen.getByRole('link', { name: 'Overview' }).focus());
    await user.keyboard('{Escape}');
    expect(nav()).toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveFocus();
  });
});

describe('AppHeader', () => {
  it('shows the name, the suffix and the secondary content on larger screens', async () => {
    const user = userEvent.setup();
    const onAppSwitch = vi.fn();
    render(
      <Frame
        breakpoint="md"
        header={
          <AppHeader appName="Plant operations" context="Erlangen" onAppSwitch={onAppSwitch} avatar={<span>SL</span>}>
            <input aria-label="Search assets" />
          </AppHeader>
        }
      />,
    );
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: 'Plant operations' })).toHaveAttribute('href', '/');
    expect(within(banner).getByText('Erlangen')).toBeInTheDocument();
    expect(within(banner).getByRole('textbox', { name: 'Search assets' })).toBeInTheDocument();
    expect(within(banner).queryByRole('button', { name: 'Open navigation' })).not.toBeInTheDocument();
    expect(within(banner).getByText('SL')).toBeInTheDocument();
    await user.click(within(banner).getByRole('button', { name: 'Switch application' }));
    expect(onAppSwitch).toHaveBeenCalled();
  });

  it('moves the secondary content into the "more" dropdown on small screens', async () => {
    const user = userEvent.setup();
    render(<Frame breakpoint="sm" />);
    const banner = screen.getByRole('banner');
    expect(within(banner).queryByText('Erlangen')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Search assets' })).not.toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: 'Alerts' })).toBeInTheDocument();
    const more = within(banner).getByRole('button', { name: 'More' });
    await user.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('textbox', { name: 'Search assets' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Search assets' })).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });

  it('wires the "more" dropdown into the keyboard order', async () => {
    const user = userEvent.setup();
    render(
      <Frame breakpoint="sm">
        <button type="button">First on the page</button>
      </Frame>,
    );
    const more = within(screen.getByRole('banner')).getByRole('button', { name: 'More' });
    // Opened from the keyboard, the panel takes focus.
    more.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Search assets' })).toHaveFocus());
    // Shift+Tab from its first control goes back to the button; Tab enters it again.
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(more).toHaveFocus();
    await user.keyboard('{Tab}');
    expect(screen.getByRole('textbox', { name: 'Search assets' })).toHaveFocus();
    // Tab past its last control closes it and moves on from the button.
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('textbox', { name: 'Search assets' })).not.toBeInTheDocument();
    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'First on the page' })).toHaveFocus();
  });
});

describe('PageHeader', () => {
  it('renders iX content header parts: title, subtitle, status, actions and back button', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <PageHeader
        title="New maintenance order"
        subtitle="MO-2232 · Draft"
        status={<span>Live</span>}
        actions={<button type="button">Save</button>}
        breadcrumb={[{ label: 'Maintenance', href: '/maintenance' }, { label: 'New order' }]}
        onBack={onBack}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'New maintenance order' })).toBeInTheDocument();
    expect(screen.getByText('MO-2232 · Draft')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('has a secondary variant and a configurable heading level', () => {
    const { container } = render(<PageHeader title="Line 3" variant="secondary" titleAs="h2" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Line 3' })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('secondary');
  });
});

describe('Section and FilterBar', () => {
  it('titles a band with an h2 and keeps the filter row a search landmark', () => {
    render(
      <>
        <FilterBar actions={<button type="button">Export</button>}>
          <input aria-label="Line" />
        </FilterBar>
        <Section title="Line 3 health" description="Early shift so far" actions={<button type="button">More</button>}>
          <p>Body</p>
        </Section>
      </>,
    );
    expect(screen.getByRole('search')).toContainElement(screen.getByRole('button', { name: 'Export' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Line 3 health' })).toBeInTheDocument();
    expect(screen.getByText('Early shift so far')).toBeInTheDocument();
  });
});
