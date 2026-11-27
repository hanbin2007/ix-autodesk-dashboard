# @ixa/ui

A React 19 UI framework for data-heavy dashboards, written from scratch on the **iX 6 in Autodesk
Colors** design system: iX 6's type scale, sizing, density and usage rules, with Autodesk.com's black
and white grounds, ink outlines and one violet accent. No Siemens iX package or component is used:
the components are rewritten in React, with styles ported from iX 6's MIT-licensed source, and the
iX icon artwork (MIT) is copied in as SVG files. The notices are in
[THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

## Set up an app

```tsx
// main.tsx
import '@ixa/ui/styles/index.css';            // once: fonts, tokens, base styles
import { UIProvider } from '@ixa/ui';

<UIProvider defaultTheme="dark" linkComponent={RouterLink}>   {/* RouterLink: your router's <a> */}
  <App />
</UIProvider>
```

`UIProvider` holds the theme and density (`useTheme()`), the toast stack (`useToast()`) and the link
component that framework links use, so the framework never depends on a router:

```tsx
import { Link } from 'react-router';
export const RouterLink = ({ href, ...rest }: LinkProps) => <Link to={href} {...rest} />;
```

- Theme: `data-theme="dark" | "light"` on `<html>`, set by the provider (`'system'` follows the OS).
  Apply the saved theme before first paint with the small script in `apps/dashboard/index.html`.
- Density: `data-density="compact"` on `<html>` (or any element) shrinks sizes, spacing and type.
- Fonts: Archivo from Google Fonts stands in for Autodesk's Artifakt faces (not free to embed). Remove
  the `@import` in `styles/index.css` to host fonts yourself.

## Tokens

All styling reads CSS custom properties generated from the design system. Use them by role:

| Need | Token |
| --- | --- |
| Page canvas / main surface / floating layer | `--si-sys-color-background-0` / `-1` / `-3` |
| Hover, pressed, selected | `--si-sys-color-background-hover` / `-active` / `-selected` |
| The one accent (primary action, focus) | `--si-sys-color-background-accent`, `--si-sys-color-effects-focus` |
| Text | `--si-sys-color-text-primary`, `-secondary`, `-disabled`; status `-success`, `-warning`, … |
| Borders | `--si-sys-color-border-1` (emphasis) … `-4` (dividers) |
| Status fills | `--si-sys-color-background-{critical,danger,warning,caution,success,information,neutral}` and `-subtle` |
| Spacing | `--si-sys-sizing-spacing-x-*` (inline), `-y-*` (block): 40 = 8px, 60 = 16px, 80 = 24px |
| Sizes | `--si-sys-sizing-size-70/80/90` = 24/32/40px control heights |
| Type | `font: var(--si-sys-typography-h2)` or class `typography-h2` |
| Motion | `--theme-default-time` (150ms) … `--theme-x-slow-time`; all 0ms under reduced motion. Easing: `--ixa-ease-out-quad`, `--ixa-ease-in-out-sine` (iX's two curves) |
| Chart series | `--ixa-chart-1` … `-6`, `--ixa-chart-muted`, `--ixa-chart-grid` |

Sources live in `tokens/`: `tokens.json` (copied from the design-system artifact), `density-compact.json`
(iX's compact overrides) and `chart-palette.json`. `npm run tokens` writes `src/styles/tokens.css` and
`src/tokens/tokens.ts`. Don't edit the generated files.

**Chart colors.** iX's categorical order starts with two cyans that are hard to tell apart and sit
outside the readable lightness band on dark grounds. `chart-palette.json` picks six steps from the same
iX data ramps that pass a color-vision check (lightness band, chroma, CVD and normal-vision
separation, 3:1 on the surface) in both themes. Assign them by entity, never by rank; a seventh
series folds into "Other".

**`--ixa-surface`.** Chart markers and sticky table headers draw a ring or fill in the color of the
surface under them. It defaults to `background-1`; Modal and Drawer set it to `background-3`. Set it
yourself if you put those on another fill.

## Components

Every component reproduces its Siemens iX 6.0.0 counterpart: the same anatomy, sizes, spacing,
typography and per-state colors, ported from iX's own compiled component CSS and render functions into
React and CSS Modules (no iX code or package is used at runtime). Each `*.module.css` starts with the
iX component it follows, and keeps iX's private `--ix-<component>--*` variables with iX's values, so a
comparison with iX stays easy. Where the framework differs on purpose, a comment says why (mostly
accessibility, or keeping a size iX doesn't have).

| Group | Components (iX counterpart) |
| --- | --- |
| Foundations | `UIProvider`, `ThemeProvider`/`useTheme`, `Text` (ix-typography), `Icon` (ix-icon, + `statusIcon`), `Stack`, `Grid`/`GridItem`, `Divider` (ix-divider), `VisuallyHidden` |
| Layout | `LayoutGrid`/`Row`/`Col` (ix-layout-grid, ix-row, ix-col), `LayoutAuto` (ix-layout-auto), `CssGrid`/`CssGridItem` (ix-css-grid), `PaneLayout`/`Pane` (ix-pane-layout, ix-pane: inline or floating, collapsing to a 40px strip) |
| Actions | `Button` (ix-button, 9 variants), `IconButton` (ix-icon-button), `LinkButton` (ix-link-button), `ToggleButton`/`IconToggleButton` (ix-toggle-button, ix-icon-toggle-button), `Menu` (ix-dropdown, with quick actions), `DropdownButton` (ix-dropdown-button), `SplitButton` (ix-split-button) |
| Forms | `Field` (ix-field-label, ix-helper-text), `Input`/`SearchInput`/`Textarea` (ix-input, ix-textarea), `NumberInput` (ix-number-input), `Select`/`MultiSelect` (ix-select with chips), `Checkbox`/`CheckboxGroup`, `RadioGroup`/`Radio`, `Toggle`, `Slider`, `SegmentedControl` (ix-toggle-button in a button group), `RangeField`, `CustomField` (ix-custom-field), `Upload` (ix-upload), `CategoryFilter` (ix-category-filter), `ExpandingSearch` (ix-expanding-search) |
| Date and time | `DatePicker` (ix-date-picker, single or range), `TimePicker` (ix-time-picker), `DatetimePicker` (ix-datetime-picker), `DateInput`/`TimeInput`/`DatetimeInput` (ix-date-input, ix-time-input, ix-datetime-input), `DateDropdown` (ix-date-dropdown, presets and custom range), `DateTimeCard`; Luxon-style format tokens without Luxon |
| Data display | `Card` + `CardHeader`/`CardContent`/`CardFooter` (ix-card), `CardList` (ix-card-list), `ActionCard`, `PushCard`, `Tile` (ix-tile), `FlipTile` (ix-flip-tile), `Kpi` (ix-kpi), `Badge` (ix-badge), `Pill` (ix-pill), `Chip` (ix-chip), `FilterChip` (ix-filter-chip), `StatusLabel`, `Avatar`, `ProgressBar` (ix-progress-indicator, linear and circular), `KeyValue`/`KeyValueList`, `EventList` (ix-event-list), `List`/`ListItem` (ix-list, ix-list-item, reorderable), `Group`/`GroupItem` (ix-group), `Tree` (ix-tree, virtualized), `Table` (iX table styles), `Pagination`, `EmptyState`, `Skeleton`, `Spinner` |
| Navigation | `Tabs`/`TabPanel` (ix-tabs), `Breadcrumb` (ix-breadcrumb, with overflow and next items), `WorkflowSteps` (ix-workflow-steps), `Blind` |
| Feedback and overlays | `MessageBar`, `useToast` (ix-toast), `Modal`, `ConfirmDialog`, `ModalShell` + `ModalHeader`/`ModalContent`/`ModalFooter`, `ModalLoading`, `showMessage`/`showModalLoading` (iX modal utilities), `Popover` (ix-popover), `Drawer`, `Tooltip`, `InfoPage` (ix-info-page) |
| Chat | `Chat`, `ChatUserMessage`, `ChatAiMessage`, `ChatAttachment`, `ChatInput` (ix-chat and its parts) |
| Charts | `LineChart`, `BarChart` (grouped, stacked), `Sparkline`, `SegmentedBar`, `BarList`, `Heatmap`, `Legend`, `ChartPanel` (iX has no chart components; these follow the tokens and dataviz rules) |
| Application frame | `AppShell` (ix-application; `contentLayout="fill"` for an edge-to-edge pane layout), `AppHeader` (ix-application-header, with the app switch modal), `SideNav` (ix-menu: icon rail, expand toggle, avatar, categories, settings/about panels with tabs, about news, theme toggle), `PageHeader` (ix-content-header), `FilterBar`, `Section` |

The application frame follows iX's breakpoints: from 1281px the menu is a 48px rail that pushes the
content when expanded; from 769px it floats over the content; below that it hides behind the header's
menu button.

Deliberate differences from iX, in short: extra `sm`/`lg` sizes on buttons, inputs and selects;
accessible names and keyboard support beyond iX where iX has none (menu Escape, focus trap stack,
named clear buttons); the page scrolls as a whole with a sticky header and menu; card defaults stay
filled; the modal closes on a backdrop click. Each one is commented where it lives.

Every component's props are typed and commented in its file; the dashboard's Components page shows
each one live. A few rules the components already follow, and that app code should too:

- One `primary` button per visual unit; `danger-*` only for destructive actions.
- Status color always comes with an icon or a word (`StatusLabel`, `Badge` with text, `MessageBar`).
  Severity, least to most: caution < warning < danger < critical.
- Icon-only controls need a label (`IconButton` makes it the tooltip too).
- Cards are static layout: no shadow, same size in a grid, never nested. Floating layers (menus,
  selects, tooltips, toasts, modals) use `background-3` with a shadow.
- Text in sentence case; values with a space before the unit: `42.6 kW`, `98.2 %`
  (`formatValue`, `formatPercent`, `formatDelta`).
- Charts: one y-axis, thin marks, a legend for two or more series, a table view for every chart
  (`ChartPanel`), tooltips on hover and keyboard focus.

## Examples

```tsx
<PageHeader title="Plant overview" actions={<Button icon="export" variant="secondary">Export CSV</Button>} />

<Grid columns={{ base: 1, md: 2, xl: 4 }} gap={60}>
  <Kpi label="OEE" value={80.1} decimals={1} unit="%" state="caution" stateLabel="Typical"
       delta={{ value: 4.1, unit: 'pt', period: 'vs previous 24 h', goodWhen: 'up' }}
       trend={<Sparkline values={oee} aria-label="OEE today" />} />
</Grid>

<ChartPanel title="Production output" table={{ columns, rows }}>
  <LineChart aria-label="Output and plan" categories={hours} area
    series={[{ id: 'out', label: 'Output', values: output }, { id: 'plan', label: 'Plan', values: plan, muted: true }]} />
</ChartPanel>

<Table caption="Assets" columns={columns} rows={assets} rowKey={(a) => a.id}
       pageSize={10} selectable onRowClick={(a) => open(a.id)} />

const toast = useToast();
toast.show({ title: 'Saved', message: 'Work order WO-1042.', type: 'success' });
```

## Adding to the framework

- A component: `src/components/<Name>/<Name>.tsx` + `<Name>.module.css`. Use tokens only (no raw hex,
  no px that a token covers), accept `className`, forward `ref` (React 19 passes it as a prop), export it
  and its prop types from `src/index.ts`, and add it to the Components page.
- An icon: copy the SVG from `@siemens/ix-icons` into `icons/svg/`, run `npm run icons`, use it by
  file name (`<Icon name="thermometer" />`).
- A token change: edit `tokens/*.json`, run `npm run tokens`.

## Not included

Every iX 6 component has a counterpart above. Left out on purpose: iX's web-component-only APIs
(imperative methods such as `clear()`, `refreshTree`, cancelable `showChange` events), the Popover API
top layer (overlays use the framework's portal layers), and iX's phone layout of the pane layout (on
phones, render a stacked layout). Charts cover the dashboard's needs (line, area, grouped and stacked
bars, ranked bars, part-to-whole, heatmap, sparkline); there is no scatter or map.
