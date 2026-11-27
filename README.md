# iX Autodesk Dashboard

A React UI framework for dashboards, **@ixa/ui**, built from scratch on the "iX 6 in Autodesk Colors"
design system, and a working **plant operations dashboard** that uses it with mock data.

- The framework does not use the Siemens iX components or packages. It reads the design system's
  tokens (colors, type, sizing, spacing, density, motion) and reimplements every iX component in React
  and CSS Modules, ported from iX 6's own component styles so they look and behave like iX. The
  ported styles and the iX icon artwork (copied in as SVG files) are MIT-licensed by Siemens; see
  [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- Dark theme first, light theme second, both from the same tokens. Compact density, reduced motion,
  keyboard access and screen-reader names throughout.
- The dashboard runs entirely in the browser: seeded mock data, an in-memory store and an async API
  layer that a real backend can replace without touching the screens.

Unofficial: neither Siemens nor Autodesk made or endorses this. No logo or brand font of either
company is included.

## Run it

Needs Node 22.22 or later (tested with Node 26.3, npm 11.16).

```bash
npm install          # once
npm run dev          # http://localhost:5180
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5180. It polls for file changes when the folder is on a `/Volumes/` share, or when `VITE_POLL=1` is set. |
| `npm run build` | Typecheck, then a production build into `dist/`. |
| `npm run preview` | Serves `dist/` on port 4173. |
| `npm test` | Unit and component tests (Vitest, jsdom). `npm run test:watch` to keep them running. |
| `npm run typecheck` | TypeScript, no output. |
| `npm run check` | Tests, typecheck and build: run before you hand work over. |
| `npm run tokens` | Regenerates the token stylesheet and token list from `packages/ui/tokens/*.json`. |
| `npm run icons` | Regenerates the icon set from `packages/ui/icons/svg/*.svg`. |

Why the scripts call `node node_modules/<tool>/…` directly: `.npmrc` turns off npm's
`node_modules/.bin` links, so the project also runs from a network share that cannot hold symlinks,
such as an SMB drive. On a normal disk everything works the same.

## Layout

```
packages/ui/                 @ixa/ui, the framework (its own README explains every part)
  tokens/                    design-system sources: tokens.json, density-compact.json, chart-palette.json
  icons/svg/                 icon artwork (iX icons, MIT) + LICENSE-ix-icons.md
  scripts/                   build-tokens.mjs, build-icons.mjs
  src/
    styles/                  index.css (entry), tokens.css (generated), base.css
    tokens/tokens.ts         generated token names and chart colors
    icons/icon-data.ts       generated icon data
    provider/                UIProvider, ThemeProvider (theme + density), link component
    components/<Name>/       one folder per component: <Name>.tsx + <Name>.module.css
    charts/                  SVG and HTML charts, scales, tooltip, legend, ChartPanel
    shell/                   AppShell, AppHeader, SideNav, PageHeader, FilterBar, Section
    utils/                   cx, hooks (focus trap, dismiss, sizes), positioning, Portal, formatting
    index.ts                 the public API: import everything from '@ixa/ui'

apps/dashboard/              the plant operations dashboard
  index.html, public/
  src/
    main.tsx                 entry: global styles + <App />
    app/                     App (providers), router (lazy pages), layout (shell, header, navigation)
    features/<page>/         one folder per page with its own components and CSS
      overview/ assets/ alarms/ energy/ maintenance/ settings/ ui-kit/
    components/              app-level shared pieces (time range, line filter, live status)
    hooks/                   useQuery, useReferenceData, useSettings, useDashboardFilters, active alarms, notifications
    services/                api.ts: the only data entry point for screens (async, swap for HTTP);
                             changes.ts: change notifications that make open screens refetch
    data/                    mock backend: types, seeded fixtures and series, in-memory db, simulation
    lib/                     domain mapping (status words and colors, units), CSV, time labels

test/setup.ts                test environment (jest-dom matchers, browser API stand-ins)
vite.config.ts               dev server, build and test config; '@ixa/ui' and '@/' aliases
tsconfig.json                one strict TypeScript project for both packages
```

The framework and the app are separate on purpose: the app imports only from `@ixa/ui` (an alias to
`packages/ui/src`), never from its internals, so the framework can move into its own repository or
npm package later.

## The dashboard

| Page | What works |
| --- | --- |
| Overview | iX KPI strip with deltas; output against plan; line status; energy by line; time allocation and downtime causes; urgent-alarm message bar; active alarms with acknowledge buttons; maintenance due; quick actions. Time range and line filters live in the URL. Export to CSV. Auto-refresh. |
| Assets | A plant hierarchy pane (plant, lines, assets) and a details pane, each collapsing to an iX side strip; search, line and status filters (in the URL); sortable, paged table or tiles. Details show status, key values, a signals group with a 24-hour trend, recent alarms, PDF documents to preview or download, and "Plan maintenance". On phones the details open in a drawer. Deep link `?asset=M-502`. |
| Alarms | Active / Acknowledged / All tabs with counts, severity filter chips, search, row selection, acknowledge one, selected or all (with confirmation), deep link `?focus=` from the header and overview. |
| Energy | Consumption, peak, cost and CO₂ KPIs; stacked consumption by line; load-by-hour heatmap; share by line; top consumers. |
| Maintenance | Work orders by status, create with validation, start, finish, reopen (with Undo) and delete (with confirmation); overdue called out. |
| Settings | Theme (dark, light, system), compact density, live updates and interval, temperature unit (°C / °F, used everywhere), alarm pop-ups and maintenance reminders. Saved in the browser. |
| Components | A live gallery of every framework component, the type scale and the color tokens. |

Every chart has a table view (the switch in its card header), a keyboard readout (focus it and use the
arrow keys) and a hover tooltip.

The data is mock. A new alarm is raised every 90 seconds while live updates are on, so badges,
notifications and lists have something to react to.

## Common changes

- **Connect a real backend.** Replace the bodies in `apps/dashboard/src/services/api.ts` with HTTP
  calls that return the same types (`src/data/types.ts`). Then `src/data` can go: nothing outside
  `services/` imports it. Screens get lookups (site, lines, people, assets, user) from
  `api.getReferenceData()` through `useReferenceData()`, and refresh when `notifyChange()`
  (`services/changes.ts`) is called, which the API does after every write. `api.startLiveFeed` is
  where a WebSocket or server-sent events stream would start and call `notifyChange()`.
- **Add a page.** Create `apps/dashboard/src/features/<name>/<Name>Page.tsx`, add a lazy route in
  `src/app/router.tsx` and a navigation entry in `src/app/layout/navigation.ts`.
- **Add a component to the framework.** Create `packages/ui/src/components/<Name>/<Name>.tsx` and
  `<Name>.module.css`, read only design-system tokens (`var(--si-sys-…)`), export it from
  `packages/ui/src/index.ts`, and show it on the Components page.
- **Change a color or a size.** Edit `packages/ui/tokens/*.json`, run `npm run tokens`. Never edit
  `tokens.css` or `tokens.ts` by hand.
- **Add an icon.** Copy its SVG from `@siemens/ix-icons` into `packages/ui/icons/svg/` and run
  `npm run icons`.

## Licenses

This project is under the MIT License ([LICENSE](LICENSE)). The design-system tokens, the component
styles the framework is ported from and the icon artwork come from Siemens iX 6.0.0 and iX icons
4.0.0, which are also MIT; their notices are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
The Autodesk colors are measured from the public autodesk.com site. The Archivo font loads from
Google Fonts and is not included.
