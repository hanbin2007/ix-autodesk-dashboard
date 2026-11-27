import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, Grid, Input, Section, Stack, Text } from '@ixa/ui';
import type { ButtonVariant } from '@ixa/ui';
import { CategoryFilter, CustomField, ExpandingSearch, FilterChip, IconToggleButton, NumberInput, Pill, RangeField, ToggleButton, Upload, formatFileSize } from '@ixa/ui';
import type { CategoryFilterState, PillVariant, ToggleButtonVariant, UploadState } from '@ixa/ui';
import { Demo, DemoRow } from '../Demo';

const toggleVariants: ToggleButtonVariant[] = [
  'primary',
  'secondary',
  'tertiary',
  'subtle-primary',
  'subtle-secondary',
  'subtle-tertiary',
];

const iconToggleVariants: ButtonVariant[] = [...toggleVariants, 'danger-primary', 'danger-secondary', 'danger-tertiary'];

const pillVariants: PillVariant[] = ['accent', 'neutral', 'success', 'information', 'warning', 'caution', 'danger', 'critical'];

const pillText: Record<string, string> = {
  accent: 'Planned',
  neutral: 'Idle',
  success: 'Running',
  information: 'Update ready',
  warning: 'Low coolant',
  caution: 'Check filter',
  danger: 'Stopped',
  critical: 'Overheated',
};

const categories = {
  line: { label: 'Line', options: ['Line 1', 'Line 2', 'Line 3', 'Line 4', 'Line 5'] },
  area: { label: 'Area', options: ['Stamping', 'Welding', 'Assembly', 'Painting', 'Packaging'] },
  status: { label: 'Status', options: ['Running', 'Idle', 'Stopped', 'Maintenance'] },
  type: { label: 'Asset type', options: ['Drive', 'Robot', 'Sensor', 'Pump', 'Press'] },
};

const assetSuggestions = ['Pump P-101', 'Pump P-102', 'Press M-204', 'Robot R-12', 'Conveyor C-7'];

const channels = ['Email', 'Text message', 'HMI banner'] as const;

/** Short, readable text for the filter state the category filter reports. */
function describeFilter(state: CategoryFilterState): string {
  const parts = [
    ...state.tokens.map((token) => `text "${token}"`),
    ...state.categories.map((c) => `${c.id} ${c.operator === 'Equal' ? '=' : '!='} ${c.value}`),
  ];
  return parts.length ? parts.join(', ') : 'No filters';
}

function NumberInputDemo() {
  const [duration, setDuration] = useState<number | null>(3);
  const [temperature, setTemperature] = useState<number | null>(68);
  const [committed, setCommitted] = useState<number | null>(3);
  return (
    <Demo
      title="Number input"
      description="Arrow keys and the stepper buttons change the value by one step. Values outside min and max are flagged when the field is left."
    >
      <Grid columns={{ base: 1, md: 2 }} gap={60}>
        <NumberInput
          label="Estimated duration (h)"
          value={duration}
          onValueChange={setDuration}
          onCommit={setCommitted}
          min={0.5}
          max={24}
          step={0.5}
          showStepperButtons
          helperText={`Between 0.5 and 24 h. Saved value: ${committed ?? 'none'} h.`}
        />
        <NumberInput
          label="Coolant temperature"
          value={temperature}
          onValueChange={setTemperature}
          end="°C"
          showStepperButtons
          invalidText={temperature !== null && temperature > 80 ? 'Above the 80 °C limit. Lower the setpoint.' : undefined}
          warningText={temperature !== null && temperature > 70 ? 'Close to the 80 °C limit.' : undefined}
          validText="Within the normal range."
        />
        <NumberInput label="Batch size" defaultValue={null} placeholder="Enter a count" min={1} required allowEmptyValueChange />
        <NumberInput
          label="Line speed (m/min)"
          defaultValue={12.5}
          textAlignment="start"
          showTextAsTooltip
          infoText="Shown as a tooltip: hover the field."
        />
        <NumberInput label="Spindle limit (rpm)" defaultValue={6000} readonly showStepperButtons />
        <NumberInput label="Firmware build" defaultValue={421} disabled showStepperButtons />
      </Grid>
    </Demo>
  );
}

function RangeFieldDemo() {
  const [from, setFrom] = useState<number | null>(40);
  const [to, setTo] = useState<number | null>(85);
  const invalid = from !== null && to !== null && from > to;
  return (
    <Demo title="Range field" description="Two fields for a from–to range, with an arrow between them.">
      <Stack gap={60}>
        <RangeField aria-label="Alarm band" type="number-range">
          <NumberInput label="Lower limit" value={from} onValueChange={setFrom} end="°C" showStepperButtons />
          <NumberInput
            label="Upper limit"
            value={to}
            onValueChange={setTo}
            end="°C"
            showStepperButtons
            invalidText={invalid ? 'Must be above the lower limit.' : undefined}
          />
        </RangeField>
        <RangeField aria-label="Shift hours" type="time-range" hideArrow>
          <Input label="Shift start" type="time" defaultValue="06:00" />
          <Input aria-label="Shift end" type="time" defaultValue="14:00" helperText="No arrow: hideArrow." />
        </RangeField>
      </Stack>
    </Demo>
  );
}

function CustomFieldDemo() {
  const [picked, setPicked] = useState<string[]>(['Email']);
  const toggle = (channel: string) =>
    setPicked((list) => (list.includes(channel) ? list.filter((c) => c !== channel) : [...list, channel]));
  return (
    <Demo title="Custom field" description="The field frame (label, helper and validation text) around any content.">
      <Stack gap={60}>
        <CustomField
          label="Alarm channels"
          required
          helperText="Operators get alarms on every channel picked."
          invalidText={picked.length === 0 ? 'Pick at least one channel.' : undefined}
        >
          <Stack direction="row" gap={40} wrap>
            {channels.map((channel) => (
              <ToggleButton
                key={channel}
                variant="secondary"
                pressed={picked.includes(channel)}
                onPressedChange={() => toggle(channel)}
              >
                {channel}
              </ToggleButton>
            ))}
          </Stack>
        </CustomField>
        <CustomField label="Report sections" warningText="The energy section adds about 2 MB." showTextAsTooltip>
          <Stack direction="row" gap={60} wrap>
            <Checkbox label="Downtime" defaultChecked />
            <Checkbox label="Energy" defaultChecked />
            <Checkbox label="Quality" />
          </Stack>
        </CustomField>
      </Stack>
    </Demo>
  );
}

function UploadDemo() {
  const [state, setState] = useState<UploadState>('select-file');
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onFiles = (files: File[]) => {
    setState('loading');
    setMessage('');
    window.clearTimeout(timer.current);
    // Stands in for the app's upload: files with "fail" in the name fail, the rest succeed.
    timer.current = window.setTimeout(() => {
      const failed = files.some((file) => file.name.toLowerCase().includes('fail'));
      setState(failed ? 'upload-failed' : 'upload-succeeded');
      setMessage(
        failed
          ? 'The import could not read the file.'
          : `${files.length} ${files.length === 1 ? 'file' : 'files'} imported (${formatFileSize(files.reduce((sum, f) => sum + f.size, 0))}).`,
      );
    }, 1200);
  };

  return (
    <Demo
      title="Upload"
      description="Drop files or choose them. The zone checks type and size; the app uploads and sets the state."
    >
      <Stack gap={60}>
        <Upload
          accept=".csv,.xlsx"
          multiple
          maxFileSize={10 * 1024 * 1024}
          state={state}
          selectFileText="+ Drag shift logs here (.csv or .xlsx, up to 10 MB) or…"
          loadingText="Importing shift logs…"
          uploadSuccessText={message}
          uploadFailedText={message}
          onFilesChanged={onFiles}
        />
        {state !== 'select-file' && state !== 'loading' && (
          <div>
            <Button variant="tertiary" icon="refresh" onClick={() => setState('select-file')}>
              Import more
            </Button>
          </div>
        )}
        <Upload state="loading" aria-label="Upload in progress" />
        <Upload state="upload-failed" aria-label="Failed upload" />
        <Upload state="upload-succeeded" aria-label="Finished upload" />
        <Upload disabled directoryUpload aria-label="Folder upload, disabled" />
      </Stack>
    </Demo>
  );
}

function ToggleButtonDemo() {
  const [grid, setGrid] = useState(true);
  return (
    <Demo title="Toggle button" description="Stays pressed until clicked again. For exclusive choices use the segmented control.">
      <Stack gap={50}>
        {toggleVariants.map((variant) => (
          <DemoRow key={variant} label={variant}>
            <ToggleButton variant={variant}>Show trend</ToggleButton>
            <ToggleButton variant={variant} icon="pin" defaultPressed>
              Pinned
            </ToggleButton>
            <IconToggleButton variant={variant} icon="star" label="Mark as favorite" />
          </DemoRow>
        ))}
        <DemoRow label="States">
          <ToggleButton icon="table" pressed={grid} onPressedChange={setGrid}>
            {grid ? 'Grid on' : 'Grid off'}
          </ToggleButton>
          <ToggleButton loading>Syncing</ToggleButton>
          <ToggleButton disabled>Locked</ToggleButton>
          <ToggleButton disabled defaultPressed>
            Locked on
          </ToggleButton>
        </DemoRow>
      </Stack>
    </Demo>
  );
}

function IconToggleButtonDemo() {
  return (
    <Demo title="Icon toggle button" description="An icon-only toggle. Its label is the accessible name and the tooltip.">
      <Stack gap={50}>
        <DemoRow label="Variants">
          {iconToggleVariants.map((variant) => (
            <IconToggleButton key={variant} variant={variant} icon="notification" label={`Mute alarms (${variant})`} defaultPressed={variant.startsWith('subtle')} />
          ))}
        </DemoRow>
        <DemoRow label="Sizes">
          <IconToggleButton size="12" icon="pin" label="Pin, 12" />
          <IconToggleButton size="16" icon="pin" label="Pin, 16" />
          <IconToggleButton size="20" icon="pin" label="Pin, 20" defaultPressed />
          <IconToggleButton size="24" icon="pin" label="Pin, 24" />
          <IconToggleButton oval icon="eye" label="Show hidden assets" defaultPressed />
        </DemoRow>
        <DemoRow label="States">
          <IconToggleButton icon="refresh" label="Auto refresh" loading />
          <IconToggleButton icon="lock" label="Lock layout" disabled />
          <IconToggleButton icon="lock" label="Layout locked" disabled defaultPressed />
          <IconToggleButton ghost icon="filter" label="Show filters (ghost)" />
          <IconToggleButton outline icon="filter" label="Show filters (outline)" />
        </DemoRow>
      </Stack>
    </Demo>
  );
}

function ChipsAndPillsDemo() {
  const [filters, setFilters] = useState(['Line 2', 'Shift B', 'Status = Running', 'Area = Welding']);
  return (
    <Demo title="Filter chip and pill" description="Filter chips are applied filters users can remove. Pills label a status or category.">
      <Stack gap={50}>
        <DemoRow label="Filter chips">
          {filters.map((filter) => (
            <FilterChip key={filter} onCloseClick={() => setFilters((list) => list.filter((f) => f !== filter))}>
              {filter}
            </FilterChip>
          ))}
          {filters.length === 0 && <Text tone="secondary">All filters removed.</Text>}
        </DemoRow>
        <DemoRow label="States">
          <FilterChip readonly>Plant = Riverside</FilterChip>
          <FilterChip disabled onCloseClick={() => {}}>
            Line 6
          </FilterChip>
          <FilterChip hideCloseButton>+3</FilterChip>
        </DemoRow>
        <DemoRow label="Pills">
          {pillVariants.map((variant) => (
            <Pill key={variant} variant={variant}>
              {pillText[variant]}
            </Pill>
          ))}
        </DemoRow>
        <DemoRow label="Outline">
          {pillVariants.map((variant) => (
            <Pill key={variant} variant={variant} outline icon="info">
              {pillText[variant]}
            </Pill>
          ))}
        </DemoRow>
        <DemoRow label="More">
          <Pill variant="custom" background="--si-sys-color-background-2" pillColor="--si-sys-color-text-primary" icon="clock">
            Night shift
          </Pill>
          <Pill variant="custom" outline background="#7a5cff" pillColor="#7a5cff">
            Pilot line
          </Pill>
          <Pill variant="success" icon="success" ariaLabelIcon="Running" />
          <Pill variant="information" alignLeft style={{ width: 160 }}>
            Aligned left
          </Pill>
          <Pill variant="neutral" tooltipText="Last calibrated on 12 March, 08:40">
            Calibrated
          </Pill>
        </DemoRow>
      </Stack>
    </Demo>
  );
}

function CategoryFilterDemo() {
  const [state, setState] = useState<CategoryFilterState>({
    tokens: [],
    categories: [{ id: 'line', value: 'Line 2', operator: 'Equal' }],
  });
  const [textState, setTextState] = useState<CategoryFilterState>({ tokens: ['pump'], categories: [] });
  return (
    <Demo
      title="Category filter"
      description="Pick a category, then a value, or type free text and press Enter. Down arrow opens the list; Backspace removes the last filter."
    >
      <Stack gap={60}>
        <Stack gap={30}>
          <CategoryFilter
            categories={categories}
            filterState={state}
            onFilterChange={setState}
            placeholder="Filter assets"
            uniqueCategories
          />
          <Text tone="secondary">Filters: {describeFilter(state)}</Text>
        </Stack>
        <Stack gap={30}>
          <CategoryFilter
            suggestions={assetSuggestions}
            filterState={textState}
            onFilterChange={setTextState}
            placeholder="Search by asset"
          />
          <Text tone="secondary">Filters: {describeFilter(textState)}</Text>
        </Stack>
        <CategoryFilter
          categories={categories}
          staticOperator="Not equal"
          placeholder="Exclude assets"
          ariaLabelFilterInput="Exclude assets (static != operator)"
        />
        <Grid columns={{ base: 1, md: 2 }} gap={60}>
          <CategoryFilter
            categories={categories}
            readonly
            defaultFilterState={{ tokens: [], categories: [{ id: 'status', value: 'Stopped', operator: 'Equal' }] }}
            ariaLabelFilterInput="Saved filter, read-only"
          />
          <CategoryFilter
            categories={categories}
            disabled
            defaultFilterState={{ tokens: ['valve'], categories: [] }}
            ariaLabelFilterInput="Filter, disabled"
          />
        </Grid>
      </Stack>
    </Demo>
  );
}

function ExpandingSearchDemo() {
  const [query, setQuery] = useState('');
  return (
    <Demo
      title="Expanding search"
      description="A search button that opens into a field. It closes again when left empty; Escape clears it."
    >
      <Stack gap={50}>
        <DemoRow label="Tertiary">
          <ExpandingSearch value={query} onValueChange={setQuery} placeholder="Search assets" />
          <Text tone="secondary">{query ? `Searching for "${query}"` : 'Nothing searched'}</Text>
        </DemoRow>
        <DemoRow label="Variants">
          <ExpandingSearch variant="primary" placeholder="Search alarms" />
          <ExpandingSearch variant="secondary" placeholder="Search alarms" />
          <ExpandingSearch variant="subtle-primary" placeholder="Search alarms" />
          <ExpandingSearch variant="subtle-secondary" placeholder="Search alarms" />
        </DemoRow>
        <DemoRow label="Full width">
          <ExpandingSearch fullWidth placeholder="Search work orders" />
        </DemoRow>
      </Stack>
    </Demo>
  );
}

/** Gallery: number input, range field, custom field, upload, toggle buttons, filter chip, pill, category filter, expanding search. */
export function InputsSection() {
  return (
    <Section
      title="More inputs"
      description="Number and range fields, a field frame for custom controls, file upload, toggle buttons, filter chips, pills and search."
    >
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <NumberInputDemo />
        <Stack gap={60}>
          <RangeFieldDemo />
          <CustomFieldDemo />
        </Stack>
      </Grid>
      <UploadDemo />
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <ToggleButtonDemo />
        <Stack gap={60}>
          <IconToggleButtonDemo />
          <ChipsAndPillsDemo />
        </Stack>
      </Grid>
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <CategoryFilterDemo />
        <ExpandingSearchDemo />
      </Grid>
    </Section>
  );
}
