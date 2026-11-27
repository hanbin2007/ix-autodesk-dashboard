import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  PageHeader,
  Radio,
  RadioGroup,
  Select,
  Slider,
  Stack,
  Toggle,
  useTheme,
  useToast,
} from '@ixa/ui';
import type { ThemePreference } from '@ixa/ui';
import { settingsStore, useSettings } from '../../hooks/useSettings';

/** Preferences. Every change applies at once and is remembered in this browser. */
export function SettingsPage() {
  const { theme, setTheme, density, setDensity } = useTheme();
  const [settings, update] = useSettings();
  const toast = useToast();

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Changes apply at once and are saved in this browser."
        actions={
          <Button
            variant="secondary"
            icon="reload"
            onClick={() => {
              settingsStore.reset();
              setTheme('dark');
              setDensity('default');
              toast.show({ title: 'Settings reset', message: 'Every setting is back to its default.', type: 'success' });
            }}
          >
            Reset to defaults
          </Button>
        }
      />
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Card>
          <CardHeader title="Appearance" icon="light-dark" />
          <CardContent>
            <Stack gap={80}>
              <RadioGroup<ThemePreference> label="Theme" value={theme} onChange={setTheme} orientation="horizontal">
                <Radio value="dark" label="Dark" />
                <Radio value="light" label="Light" />
                <Radio value="system" label="Same as system" />
              </RadioGroup>
              <Divider />
              <Toggle
                label="Compact density"
                description="Smaller type, controls and spacing: more data on screen."
                checked={density === 'compact'}
                onChange={(on) => setDensity(on ? 'compact' : 'default')}
              />
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Data" icon="refresh" />
          <CardContent>
            <Stack gap={80}>
              <Toggle
                label="Live updates"
                description="Refresh dashboards and alarms automatically."
                checked={settings.liveUpdates}
                onChange={(on) => update({ liveUpdates: on })}
              />
              <Slider
                label="Refresh interval"
                min={10}
                max={120}
                step={5}
                value={settings.refreshSeconds}
                onChange={(v) => update({ refreshSeconds: v })}
                formatValue={(v) => `${v} s`}
                showLimits
                disabled={!settings.liveUpdates}
                helperText={settings.liveUpdates ? undefined : 'Turn on live updates to set the interval.'}
              />
              <Select
                label="Temperature unit"
                options={[
                  { value: 'C', label: 'Celsius (°C)' },
                  { value: 'F', label: 'Fahrenheit (°F)' },
                ]}
                value={settings.temperatureUnit}
                onChange={(v) => v && update({ temperatureUnit: v })}
                width={240}
              />
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Notifications" icon="notification" subtitle="What you are told about" />
          <CardContent>
            <Stack gap={50}>
              <Toggle
                label="Critical and danger alarms"
                description="Pop up when they are raised."
                checked={settings.notifyCritical}
                onChange={(on) => update({ notifyCritical: on })}
              />
              <Toggle
                label="Warning and caution alarms"
                description="Pop up when they are raised."
                checked={settings.notifyWarnings}
                onChange={(on) => update({ notifyWarnings: on })}
              />
              <Toggle
                label="Maintenance reminders"
                description="Work orders that are overdue or due by tomorrow, once per visit."
                checked={settings.notifyMaintenance}
                onChange={(on) => update({ notifyMaintenance: on })}
              />
            </Stack>
          </CardContent>
        </Card>
      </Grid>
    </>
  );
}
