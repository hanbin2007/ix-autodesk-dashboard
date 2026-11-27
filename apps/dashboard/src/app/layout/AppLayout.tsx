import { useEffect, useMemo } from 'react';
import { Outlet, useLocation, useMatches } from 'react-router';
import { AppHeader, AppShell, SideNav, useToast } from '@ixa/ui';
import type { NavSection } from '@ixa/ui';
import { ActiveAlarmsProvider, useActiveAlarms } from '../../hooks/useActiveAlarms';
import { useNotifications } from '../../hooks/useNotifications';
import type { RouteHandle } from '../router';
import { ReferenceDataProvider, useReferenceData } from '../../hooks/useReferenceData';
import { AboutPanel } from './AboutPanel';
import { HeaderActions } from './HeaderActions';
import { HeaderSearch } from './HeaderSearch';
import { navFooter, navSections } from './navigation';

const titles: Record<string, string> = {
  '/': 'Overview',
  '/assets': 'Assets',
  '/alarms': 'Alarms',
  '/energy': 'Energy',
  '/maintenance': 'Maintenance',
  '/settings': 'Settings',
  '/components': 'Components',
};

/** The frame around every page: header, side navigation and the routed page. */
export function AppLayout() {
  return (
    <ReferenceDataProvider>
      <ActiveAlarmsProvider>
        <LayoutFrame />
      </ActiveAlarmsProvider>
    </ReferenceDataProvider>
  );
}

function LayoutFrame() {
  const location = useLocation();
  const matches = useMatches();
  const { site, currentUser } = useReferenceData();
  const { alarms } = useActiveAlarms();
  const toast = useToast();
  useNotifications();

  // The alarm count is an iX menu notification badge on the Alarms item.
  const sections = useMemo<NavSection[]>(
    () =>
      navSections.map((section) => ({
        ...section,
        items: section.items.map((item) => (item.id === 'alarms' ? { ...item, notifications: alarms.length || undefined } : item)),
      })),
    [alarms.length],
  );

  useEffect(() => {
    document.title = `${titles[location.pathname] ?? 'Not found'} · Plant operations`;
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const isActive = (href: string) => (href === '/' ? location.pathname === '/' : location.pathname.startsWith(href));
  const contentLayout = matches.some((m) => (m.handle as RouteHandle | undefined)?.contentLayout === 'fill') ? 'fill' : 'page';

  return (
    <AppShell
      locationKey={location.pathname}
      storageKey="plant-ops-menu"
      contentLayout={contentLayout}
      header={
        <AppHeader appName="Plant operations" context={site.name} actions={<HeaderActions />}>
          <HeaderSearch />
        </AppHeader>
      }
      nav={
        <SideNav
          sections={sections}
          footerItems={navFooter}
          isActive={isActive}
          avatar={{
            name: currentUser.name,
            extra: currentUser.role,
            items: [{ id: 'settings', label: 'Settings', icon: 'cogwheel', href: '/settings' }],
            onLogout: () => toast.show({ title: 'Demo mode', message: 'Sign-in is not part of this demo.', type: 'information' }),
          }}
          enableToggleTheme
          about={{ label: 'About', content: <AboutPanel /> }}
        />
      }
    >
      <Outlet />
    </AppShell>
  );
}
