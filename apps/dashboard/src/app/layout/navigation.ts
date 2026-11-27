import type { NavItem, NavSection } from '@ixa/ui';

/** Side navigation (the iX menu). The alarm count is filled in at runtime by AppLayout. */
export const navSections: NavSection[] = [
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: 'dashboard', href: '/' },
      { id: 'assets', label: 'Assets', icon: 'plant', href: '/assets' },
      { id: 'alarms', label: 'Alarms', icon: 'alarm-bell', href: '/alarms' },
      { id: 'energy', label: 'Energy', icon: 'electrical-energy', href: '/energy' },
      { id: 'maintenance', label: 'Maintenance', icon: 'maintenance', href: '/maintenance' },
      { id: 'components', label: 'Components', icon: 'tiles', href: '/components' },
    ],
  },
];

/** Bottom of the menu, above the theme toggle and About (iX order). */
export const navFooter: NavItem[] = [{ id: 'settings', label: 'Settings', icon: 'cogwheel', href: '/settings' }];
