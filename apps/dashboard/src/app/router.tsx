import { createBrowserRouter } from 'react-router';
import type { ShellContentLayout } from '@ixa/ui';
import { OverviewPage } from '../features/overview/OverviewPage';
import { AppLayout } from './layout/AppLayout';
import { NotFoundPage } from './NotFoundPage';
import { PageLoading } from './PageLoading';

/**
 * The route table. Each feature folder owns one page. The overview loads with the app; every
 * other page is its own chunk, loaded when first opened. To add a page: create
 * features/<name>/<Name>Page.tsx, add a route here and an entry in layout/navigation.ts.
 */

/** Per-route options the layout reads (route `handle`). */
export interface RouteHandle {
  /** `fill` gives the page the whole content area, with no padding (for pane layouts). */
  contentLayout?: ShellContentLayout;
}
export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      { index: true, element: <OverviewPage /> },
      {
        path: 'assets',
        // Panes run edge to edge under the header (see AppLayout).
        handle: { contentLayout: 'fill' } satisfies RouteHandle,
        lazy: async () => ({ Component: (await import('../features/assets/AssetsPage')).AssetsPage }),
      },
      { path: 'alarms', lazy: async () => ({ Component: (await import('../features/alarms/AlarmsPage')).AlarmsPage }) },
      { path: 'energy', lazy: async () => ({ Component: (await import('../features/energy/EnergyPage')).EnergyPage }) },
      {
        path: 'maintenance',
        lazy: async () => ({ Component: (await import('../features/maintenance/MaintenancePage')).MaintenancePage }),
      },
      { path: 'settings', lazy: async () => ({ Component: (await import('../features/settings/SettingsPage')).SettingsPage }) },
      { path: 'components', lazy: async () => ({ Component: (await import('../features/ui-kit/UiKitPage')).UiKitPage }) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
