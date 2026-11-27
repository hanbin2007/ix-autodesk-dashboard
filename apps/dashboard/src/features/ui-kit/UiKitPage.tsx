import { Badge, PageHeader, SegmentedControl, Toggle, iconNames, useTheme } from '@ixa/ui';
import type { ThemePreference } from '@ixa/ui';
import { ActionsSection } from './ActionsSection';
import { CardsSection } from './CardsSection';
import { ChartsSection } from './ChartsSection';
import { DataSection } from './DataSection';
import { DisplaySection } from './DisplaySection';
import { FeedbackSection } from './FeedbackSection';
import { FormsSection } from './FormsSection';
import { FoundationsSection } from './FoundationsSection';
import { ChatLayoutSection } from './more/ChatLayoutSection';
import { DateTimeSection } from './more/DateTimeSection';
import { InputsSection } from './more/InputsSection';
import { OverlaySection } from './more/OverlaySection';
import { StructureSection } from './more/StructureSection';
import styles from './UiKitPage.module.css';

/**
 * The component gallery: every @ixa/ui component, live, with plant-operations content.
 * Each section lives in its own file in this folder.
 */
export function UiKitPage() {
  const { theme, setTheme, density, setDensity } = useTheme();

  return (
    <div className={styles.page}>
      <PageHeader
        title="Components"
        subtitle="The @ixa/ui framework on the iX 6 in Autodesk Colors design system. Everything here is live."
        status={<Badge type="label" variant="neutral" appearance="subtle">{iconNames.length} icons</Badge>}
        className={styles.pageHeader}
      />

      <div className={styles.themeBar} aria-label="Display settings for this page" role="group">
        <span className={styles.rowLabel}>Theme</span>
        <SegmentedControl<ThemePreference>
          aria-label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'dark', label: 'Dark', icon: 'moon' },
            { value: 'light', label: 'Light', icon: 'sun' },
            { value: 'system', label: 'System', icon: 'light-dark' },
          ]}
        />
        <Toggle
          className={styles.densityToggle}
          label="Compact density"
          checked={density === 'compact'}
          onChange={(on) => setDensity(on ? 'compact' : 'default')}
        />
      </div>

      <FoundationsSection />
      <ActionsSection />
      <FormsSection />
      <InputsSection />
      <DateTimeSection />
      <DisplaySection />
      <CardsSection />
      <StructureSection />
      <DataSection />
      <FeedbackSection />
      <OverlaySection />
      <ChartsSection />
      <ChatLayoutSection />
    </div>
  );
}
