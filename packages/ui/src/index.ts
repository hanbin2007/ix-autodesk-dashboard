/**
 * @ixa/ui: a React UI framework for dashboards, built on the "iX 6 in Autodesk Colors" design
 * system. Import the stylesheet once (import '@ixa/ui/styles/index.css') and wrap the app in
 * <UIProvider>.
 */

// Foundations
export { UIProvider } from './provider/UIProvider';
export type { UIProviderProps } from './provider/UIProvider';
export { ThemeProvider, useTheme } from './provider/ThemeProvider';
export type { Density, ResolvedTheme, ThemeContextValue, ThemePreference } from './provider/ThemeProvider';
export { UILink } from './provider/LinkContext';
export type { LinkComponent, LinkProps } from './provider/LinkContext';
export * from './tokens/tokens';
export { iconNames } from './icons/icon-data';

// Utilities
export { cx } from './utils/cx';
export {
  formatCompact,
  formatDate,
  formatDateTime,
  formatDelta,
  formatNumber,
  formatPercent,
  formatRelative,
  formatTime,
  formatValue,
} from './utils/format';
export {
  FOCUS_ALLOW_ATTRIBUTE,
  lockScroll,
  useControllableState,
  useDismiss,
  useElementSize,
  useFocusTrap,
  useMediaQuery,
  useScrollLock,
} from './utils/hooks';
export { Portal } from './utils/Portal';
export { Easing, prefersReducedMotion, readTime, useHeld, usePresence } from './utils/presence';
export type { Presence, PresenceState } from './utils/presence';
export type { FloatingOptions, FloatingPosition, Placement } from './utils/position';

// Typography and icons
export { Text } from './components/Text/Text';
export type { TextProps, TextTone } from './components/Text/Text';
export { Icon, statusIcon } from './components/Icon/Icon';
export type { IconName, IconProps, IconSize, IconTone } from './components/Icon/Icon';

// Layout
export { Divider, Grid, GridItem, Stack, VisuallyHidden } from './components/Layout/Layout';
export type { DividerProps, GridItemProps, GridProps, SpaceStep, StackProps } from './components/Layout/Layout';
export { Col, LayoutGrid, Row } from './components/LayoutGrid/LayoutGrid';
export type { ColProps, ColSize, LayoutGridGap, LayoutGridProps, RowProps } from './components/LayoutGrid/LayoutGrid';
export { LayoutAuto } from './components/LayoutGrid/LayoutAuto';
export type { LayoutAutoBreakpoint, LayoutAutoProps } from './components/LayoutGrid/LayoutAuto';
export { CssGrid, CssGridItem, cssGridTemplate } from './components/LayoutGrid/CssGrid';
export type { CssGridBreakpoint, CssGridItemProps, CssGridProps, CssGridTemplate } from './components/LayoutGrid/CssGrid';

// Chat (iX 6)
export { Chat } from './components/Chat/Chat';
export type { ChatProps } from './components/Chat/Chat';
export { ChatUserMessage } from './components/Chat/ChatUserMessage';
export type { ChatUserMessageProps } from './components/Chat/ChatUserMessage';
export { ChatAiMessage } from './components/Chat/ChatAiMessage';
export type { ChatAiMessageProps, ChatAiMessageStatus } from './components/Chat/ChatAiMessage';
export { ChatAttachment } from './components/Chat/ChatAttachment';
export type { ChatAttachmentProps, ChatAttachmentStatus } from './components/Chat/ChatAttachment';
export { ChatInput } from './components/Chat/ChatInput';
export type { ChatInputProps, ChatInputState } from './components/Chat/ChatInput';

// Actions
export { Button } from './components/Button/Button';
export type { ButtonProps, ButtonSize, ButtonVariant } from './components/Button/Button';
export { LinkButton } from './components/Button/LinkButton';
export type { LinkButtonIcon, LinkButtonProps } from './components/Button/LinkButton';
export { IconButton } from './components/IconButton/IconButton';
export type { IconButtonIconSize, IconButtonProps } from './components/IconButton/IconButton';
export { DropdownButton, Menu, SplitButton } from './components/Menu/Menu';
export type {
  DropdownButtonProps,
  MenuAction,
  MenuEntry,
  MenuProps,
  MenuQuickAction,
  MenuTriggerProps,
  SplitButtonProps,
} from './components/Menu/Menu';

// Forms
export { Field } from './components/Field/Field';
export type { FieldMessageProps, FieldProps, ValidationState } from './components/Field/Field';
export { Input, SearchInput, Textarea } from './components/Input/Input';
export type { InputProps, SearchInputProps, TextareaProps } from './components/Input/Input';
export { MultiSelect, Select } from './components/Select/Select';
export type { MultiSelectProps, SelectOption, SelectProps } from './components/Select/Select';
export { Checkbox, CheckboxGroup } from './components/Checkbox/Checkbox';
export type { CheckboxGroupProps, CheckboxProps } from './components/Checkbox/Checkbox';
export { Radio, RadioGroup } from './components/Radio/Radio';
export type { RadioGroupProps, RadioProps } from './components/Radio/Radio';
export { Toggle } from './components/Toggle/Toggle';
export type { ToggleProps } from './components/Toggle/Toggle';
export { Slider } from './components/Slider/Slider';
export type { SliderProps } from './components/Slider/Slider';
export { SegmentedControl } from './components/SegmentedControl/SegmentedControl';
export type {
  SegmentOption,
  SegmentedControlProps,
  SegmentedControlVariant,
} from './components/SegmentedControl/SegmentedControl';

export { NumberInput, parseNumber, stepNumber } from './components/NumberInput/NumberInput';
export type { NumberInputProps, NumberInputValidity } from './components/NumberInput/NumberInput';
export { RangeField } from './components/RangeField/RangeField';
export type { RangeFieldProps, RangeFieldType } from './components/RangeField/RangeField';
export { CustomField } from './components/CustomField/CustomField';
export type { CustomFieldProps, CustomFieldRenderProps } from './components/CustomField/CustomField';
export { Upload, fileMatchesAccept, formatFileSize } from './components/Upload/Upload';
export type { UploadProps, UploadRejection, UploadRejectionReason, UploadState } from './components/Upload/Upload';
export { IconToggleButton, ToggleButton } from './components/ToggleButton/ToggleButton';
export type { IconToggleButtonProps, ToggleButtonProps, ToggleButtonVariant } from './components/ToggleButton/ToggleButton';
export { CategoryFilter } from './components/CategoryFilter/CategoryFilter';
export type {
  CategoryFilterCategory,
  CategoryFilterInputState,
  CategoryFilterProps,
  CategoryFilterState,
  CategoryFilterToken,
  LogicalFilterOperator,
} from './components/CategoryFilter/CategoryFilter';
export { ExpandingSearch } from './components/ExpandingSearch/ExpandingSearch';
export type { ExpandingSearchProps } from './components/ExpandingSearch/ExpandingSearch';

// Date and time
export { DatePicker } from './components/DatePicker/DatePicker';
export type { DateChangeEvent, DatePickerProps, DateRange } from './components/DatePicker/DatePicker';
export { TimePicker } from './components/TimePicker/TimePicker';
export type { TimePickerProps } from './components/TimePicker/TimePicker';
export { DatetimePicker } from './components/DatetimePicker/DatetimePicker';
export type { DatetimePickerProps, DatetimeSelectEvent, DatetimeValue } from './components/DatetimePicker/DatetimePicker';
export { DateInput } from './components/DateInput/DateInput';
export type { DateInputProps } from './components/DateInput/DateInput';
export { TimeInput } from './components/DateInput/TimeInput';
export type { TimeInputProps } from './components/DateInput/TimeInput';
export { DatetimeInput } from './components/DateInput/DatetimeInput';
export type { DatetimeInputProps } from './components/DateInput/DatetimeInput';
export type { PickerValidityState } from './components/DateInput/PickerField';
export { DateDropdown } from './components/DateDropdown/DateDropdown';
export type {
  DateDropdownProps,
  DateDropdownValue,
  DateRangeChangeEvent,
  DateRangeOption,
} from './components/DateDropdown/DateDropdown';
export { DateTimeCard } from './components/DateTime/DateTimeCard';
export type { DateTimeCardCorners, DateTimeCardProps } from './components/DateTime/DateTimeCard';

// Data display
export { FilterChip } from './components/FilterChip/FilterChip';
export type { FilterChipProps } from './components/FilterChip/FilterChip';
export { Pill } from './components/Pill/Pill';
export type { PillProps, PillVariant } from './components/Pill/Pill';
export { Card, CardContent, CardFooter, CardHeader } from './components/Card/Card';
export type { CardHeaderProps, CardProps, CardVariant } from './components/Card/Card';
export { CardAccordion } from './components/CardAccordion/CardAccordion';
export type { CardAccordionProps } from './components/CardAccordion/CardAccordion';
export { ActionCard } from './components/ActionCard/ActionCard';
export type { ActionCardProps } from './components/ActionCard/ActionCard';
export { PushCard } from './components/PushCard/PushCard';
export type { PushCardProps } from './components/PushCard/PushCard';
export { Kpi } from './components/Kpi/Kpi';
export type { KpiDelta, KpiProps, KpiState } from './components/Kpi/Kpi';
export { Badge } from './components/Badge/Badge';
export type { BadgeProps, BadgeType, BadgeVariant, StatusVariant } from './components/Badge/Badge';
export { Chip } from './components/Chip/Chip';
export type { ChipProps } from './components/Chip/Chip';
export { Avatar, initials } from './components/Avatar/Avatar';
export type { AvatarProps } from './components/Avatar/Avatar';
export { StatusLabel } from './components/StatusLabel/StatusLabel';
export type { Status, StatusLabelProps } from './components/StatusLabel/StatusLabel';
export { ProgressBar } from './components/ProgressBar/ProgressBar';
export type { ProgressBarProps, ProgressSize, ProgressStatus } from './components/ProgressBar/ProgressBar';
export { KeyValue, KeyValueList } from './components/KeyValue/KeyValue';
export type { KeyValueItem, KeyValueListProps, KeyValueProps } from './components/KeyValue/KeyValue';
export { List, ListItem, ListItemSeparator } from './components/List/List';
export type {
  ListActionAlignment,
  ListDragBehavior,
  ListItemGap,
  ListItemOrderChange,
  ListItemProps,
  ListItemSeparatorProps,
  ListProps,
  ListVariant,
} from './components/List/List';
export { CardList } from './components/CardList/CardList';
export type { CardListProps, CardListStyle } from './components/CardList/CardList';
export { Tile } from './components/Tile/Tile';
export type { TileProps, TileSize } from './components/Tile/Tile';
export { FlipTile, FlipTileContent } from './components/FlipTile/FlipTile';
export type { FlipTileContentProps, FlipTileProps, FlipTileVariant } from './components/FlipTile/FlipTile';
export { EventList, EventListItem } from './components/EventList/EventList';
export type { EventListItemProps, EventListProps } from './components/EventList/EventList';
export { Table, sortRows } from './components/Table/Table';
export type { SortDirection, SortState, TableColumn, TableProps } from './components/Table/Table';
export { Pagination, pageItems, pageList } from './components/Pagination/Pagination';
export type { PageItem, PaginationProps } from './components/Pagination/Pagination';
export { EmptyState } from './components/EmptyState/EmptyState';
export type { EmptyStateProps } from './components/EmptyState/EmptyState';
export { Skeleton } from './components/Skeleton/Skeleton';
export type { SkeletonProps } from './components/Skeleton/Skeleton';
export { Spinner } from './components/Spinner/Spinner';
export type { SpinnerProps, SpinnerSize } from './components/Spinner/Spinner';

// Navigation and disclosure
export { TabPanel, Tabs } from './components/Tabs/Tabs';
export type { TabItem, TabPanelProps, TabsProps } from './components/Tabs/Tabs';
export { Breadcrumb } from './components/Breadcrumb/Breadcrumb';
export type { BreadcrumbItem, BreadcrumbProps } from './components/Breadcrumb/Breadcrumb';
export { Blind } from './components/Blind/Blind';
export type { BlindProps } from './components/Blind/Blind';
export { Tree, TreeItem } from './components/Tree/Tree';
export type {
  TreeItemProps,
  TreeItemState,
  TreeModel,
  TreeModelItem,
  TreeNode,
  TreeProps,
  TreeRenderNode,
} from './components/Tree/Tree';
export { Group, GroupContextMenu, GroupItem } from './components/Group/Group';
export type { GroupContextMenuProps, GroupItemProps, GroupProps } from './components/Group/Group';
export { WorkflowStep, WorkflowSteps } from './components/WorkflowSteps/WorkflowSteps';
export type { WorkflowStepProps, WorkflowStepStatus, WorkflowStepsProps } from './components/WorkflowSteps/WorkflowSteps';

// Feedback and overlays
export { MessageBar } from './components/MessageBar/MessageBar';
export type { MessageBarProps, MessageType } from './components/MessageBar/MessageBar';
export { ToastProvider, useToast } from './components/Toast/Toast';
export type { ToastOptions, ToastType } from './components/Toast/Toast';
export { ConfirmDialog, Modal } from './components/Modal/Modal';
export type { ConfirmDialogProps, ModalProps, ModalSize } from './components/Modal/Modal';
export {
  LoadingModal,
  MessageModal,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalLoading,
  ModalShell,
  showMessage,
  showModalLoading,
  useModalShell,
} from './components/Modal/ModalParts';
export type {
  LoadingModalProps,
  MessageAction,
  MessageConfig,
  MessageModalProps,
  MessageResult,
  ModalContentProps,
  ModalDismissReason,
  ModalFooterProps,
  ModalHeaderProps,
  ModalLoadingHandle,
  ModalLoadingProps,
  ModalShellProps,
} from './components/Modal/ModalParts';
export { Drawer } from './components/Drawer/Drawer';
export type { DrawerProps } from './components/Drawer/Drawer';
export { Tooltip } from './components/Tooltip/Tooltip';
export type { TooltipProps } from './components/Tooltip/Tooltip';
export { Popover, PopoverContent, PopoverFooter, PopoverHeader, PopoverImage, usePopover } from './components/Popover/Popover';
export type {
  PopoverContentProps,
  PopoverFooterProps,
  PopoverHeaderProps,
  PopoverImageProps,
  PopoverPlacement,
  PopoverProps,
  PopoverTriggerMode,
  PopoverTriggerProps,
} from './components/Popover/Popover';
export { InfoPage } from './components/InfoPage/InfoPage';
export type { InfoPageProps } from './components/InfoPage/InfoPage';

// Panes
export { Pane, PaneLayout } from './components/Pane/Pane';
export type { PaneComposition, PaneLayoutKind, PaneLayoutProps, PaneProps, PaneSize, PaneVariant } from './components/Pane/Pane';

// Charts
export { LineChart } from './charts/LineChart';
export type { LineChartProps, ReferenceLine } from './charts/LineChart';
export { BarChart } from './charts/BarChart';
export type { BarChartProps } from './charts/BarChart';
export { Sparkline } from './charts/Sparkline';
export type { SparklineProps } from './charts/Sparkline';
export { SegmentedBar } from './charts/SegmentedBar';
export type { SegmentPart, SegmentedBarProps } from './charts/SegmentedBar';
export { BarList } from './charts/BarList';
export type { BarListItem, BarListProps } from './charts/BarList';
export { Heatmap } from './charts/Heatmap';
export type { HeatmapProps } from './charts/Heatmap';
export { Legend } from './charts/Legend';
export type { LegendItem } from './charts/Legend';
export { ChartPanel } from './charts/ChartPanel';
export type { ChartPanelProps, ChartTableData } from './charts/ChartPanel';
export type { ChartSeries, ValueFormatter } from './charts/types';

// Application frame
export { AppShell, useAppShell } from './shell/AppShell';
export type { AppShellProps, ShellBreakpoint, ShellContentLayout, ShellContextValue } from './shell/AppShell';
export { AppHeader, ApplicationSwitchModal } from './shell/AppHeader';
export type { AppHeaderProps, AppSwitchApp, AppSwitchConfig, ApplicationSwitchModalProps } from './shell/AppHeader';
export { SideNav } from './shell/SideNav';
export type {
  NavItem,
  NavSection,
  SideNavAboutNews,
  SideNavAvatar,
  SideNavAvatarItem,
  SideNavPanel,
  SideNavPanelItem,
  SideNavProps,
} from './shell/SideNav';
export { FilterBar, PageHeader, Section } from './shell/PageHeader';
export type { FilterBarProps, PageHeaderProps, SectionProps } from './shell/PageHeader';
