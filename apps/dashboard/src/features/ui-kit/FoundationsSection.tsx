import { useEffect, useState } from 'react';
import { Grid, Section, Text, chartSeriesColors, typographyStyles, useTheme } from '@ixa/ui';
import type { TypographyStyle } from '@ixa/ui';
import { Demo } from './Demo';
import styles from './UiKitPage.module.css';

const typeSamples: Partial<Record<TypographyStyle, string>> = {
  'display-xxl': '98.2 %',
  'display-xl': '42.6 kW',
  'display-lg': '1,284',
  display: '73.5 °C',
  h1: 'Plant overview',
  h2: 'Energy consumption',
  h3: 'Line 3 drives',
  h4: 'Motor M-204',
  h5: 'Maintenance schedule',
  h6: 'Last updated',
  'body-lg': 'Select an event to view values.',
  'body-paragraph': 'Values are displayed when you select events. Select Submit to save changes.',
  body: 'Save changes',
  'body-sm': 'Updated 2 minutes ago',
  'code-lg': 'setTheme("dark")',
  code: '<Button variant="primary">',
  'code-sm': '--si-sys-color-text-primary',
};

function sampleFor(style: TypographyStyle): string {
  const base = style.replace(/-(sbold|bold)$/, '') as TypographyStyle;
  return typeSamples[style] ?? typeSamples[base] ?? 'Plant overview';
}

/** Reads a token's current value from <html>, again whenever the theme changes. */
function useTokenValue(name: string): string {
  const { resolvedTheme, density } = useTheme();
  const [value, setValue] = useState('');
  useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim());
  }, [name, resolvedTheme, density]);
  return value;
}

function Swatch({ name, label }: { name: string; label?: string }) {
  const value = useTokenValue(name);
  return (
    <div className={styles.swatch}>
      <div className={styles.swatchColor} style={{ background: `var(--${name})` }} />
      <div className={styles.swatchMeta}>
        <span className={styles.swatchName}>{label ?? name.replace('si-sys-color-', '')}</span>
        <span className={styles.swatchValue}>{value || '—'}</span>
      </div>
    </div>
  );
}

function TextSwatch({ name }: { name: string }) {
  const value = useTokenValue(name);
  return (
    <div className={styles.swatch}>
      <div className={styles.textSample} style={{ color: `var(--${name})` }}>
        Aa 42.6 kW
      </div>
      <div className={styles.swatchMeta}>
        <span className={styles.swatchName}>{name.replace('si-sys-color-', '')}</span>
        <span className={styles.swatchValue}>{value || '—'}</span>
      </div>
    </div>
  );
}

const statuses = ['success', 'information', 'caution', 'warning', 'danger', 'critical'] as const;
const statusWords: Record<(typeof statuses)[number], string> = {
  success: 'Running',
  information: 'Changeover',
  caution: 'Slow cycle',
  warning: 'Overheating',
  danger: 'Fault',
  critical: 'Pressure loss',
};

export function FoundationsSection() {
  return (
    <Section
      title="Foundations"
      description="Type, color and data colors come from tokens, so they follow the theme and density."
    >
      <Demo title="Typography" description="One h1 per page. Display styles are for metrics, never headings.">
        <div className={styles.typeList}>
          {typographyStyles.map((style) => (
            <div key={style} className={styles.typeRow}>
              <code className={styles.typeName}>typography-{style}</code>
              <Text as="p" variant={style} truncate>
                {sampleFor(style)}
              </Text>
            </div>
          ))}
        </div>
      </Demo>

      <Grid columns={{ base: 1, xl: 2 }} gap={60}>
        <Demo title="Surfaces" description="Canvas, surfaces, floating layers and interaction states.">
          <div className={styles.swatchGrid}>
            {['0', '1', '2', '3', '4', 'hover', 'active', 'selected', 'accent', 'inverse'].map((step) => (
              <Swatch key={step} name={`si-sys-color-background-${step}`} />
            ))}
          </div>
        </Demo>
        <Demo title="Text and borders" description="Ink for text and outlines; violet only as a fill and focus color.">
          <div className={styles.swatchGrid}>
            {['primary', 'secondary', 'disabled', 'accent'].map((role) => (
              <TextSwatch key={role} name={`si-sys-color-text-${role}`} />
            ))}
            {['1', '2', '3', '4', 'accent', 'accent-active'].map((step) => (
              <Swatch key={step} name={`si-sys-color-border-${step}`} />
            ))}
            <Swatch name="si-sys-color-effects-focus" />
          </div>
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, xl: 2 }} gap={60}>
        <Demo title="Status colors" description="Caution < warning < danger < critical. Always paired with a word or icon.">
          <div className={styles.statusGrid}>
            {statuses.map((status) => (
              <div key={status} className={styles.statusPair}>
                <span
                  className={styles.statusFill}
                  style={{
                    background: `var(--si-sys-color-background-${status})`,
                    color: `var(--si-sys-color-text-on-${status})`,
                  }}
                >
                  {statusWords[status]}
                </span>
                <span
                  className={styles.statusSubtle}
                  style={{
                    background: `var(--si-sys-color-background-${status}-subtle)`,
                    color: `var(--si-sys-color-text-${status})`,
                  }}
                >
                  {status}
                </span>
              </div>
            ))}
          </div>
        </Demo>
        <Demo
          title="Chart series"
          description="Six validated steps for categorical data. Assign by entity, in this order; a seventh series folds into Other."
        >
          <div className={styles.swatchGrid}>
            {chartSeriesColors.map((color, index) => {
              const name = color.replace(/^var\(--(.+)\)$/, '$1');
              return <Swatch key={name} name={name} label={`Series ${index + 1}`} />;
            })}
          </div>
        </Demo>
      </Grid>
    </Section>
  );
}
