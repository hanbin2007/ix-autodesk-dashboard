import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { formatDelta, formatNumber } from '../../utils/format';
import { Icon, statusIcon } from '../Icon/Icon';
import styles from './Kpi.module.css';

export type KpiState = 'neutral' | 'accent' | 'success' | 'information' | 'caution' | 'warning' | 'danger' | 'critical';

export interface KpiDelta {
  /** Signed change. */
  value: number;
  unit?: string;
  /** What it is compared with, e.g. "vs previous 7 d". */
  period: string;
  /** Whether a rise is good (output) or bad (energy, alarms). Colors the delta. */
  goodWhen?: 'up' | 'down';
  decimals?: number;
}

export interface KpiProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onClick'> {
  label: string;
  value: number | string;
  unit?: string;
  decimals?: number;
  /**
   * Status of the measured value: the iX state underline in the status color, plus the status
   * icon before the label (not for neutral and accent). Say it in words with `stateLabel`.
   */
  state?: KpiState;
  stateLabel?: string;
  delta?: KpiDelta;
  /** A small trend (Sparkline) under the value. */
  trend?: ReactNode;
  footer?: ReactNode;
  /** md: the iX value size (h3). lg: a bigger display value for hero tiles. */
  size?: 'md' | 'lg';
  /** Render on a card surface (default) or bare, e.g. several KPIs inside one Card. */
  surface?: boolean;
  /** iX orientation: label left and value right (horizontal), or label above value (vertical). */
  orientation?: 'horizontal' | 'vertical';
  /** Makes the KPI one target (iX KPIs are pressable: hover and pressed backgrounds). */
  onClick?: () => void;
}

const stateNames: Record<KpiState, string> = {
  neutral: 'Neutral',
  accent: 'Accent',
  success: 'Success',
  information: 'Information',
  caution: 'Caution',
  warning: 'Warning',
  danger: 'Danger',
  critical: 'Critical',
};

/** iX KPI: a label and a measured value with its unit over a state underline, readable at a glance. */
export function Kpi({
  label,
  value,
  unit,
  decimals,
  state = 'neutral',
  stateLabel,
  delta,
  trend,
  footer,
  size = 'md',
  surface = true,
  orientation = 'horizontal',
  onClick,
  className,
  ...rest
}: KpiProps) {
  const shown = typeof value === 'number' ? formatNumber(value, { decimals, maxDecimals: decimals ?? 1 }) : value;
  const deltaTone = !delta
    ? undefined
    : delta.value === 0 || !delta.goodWhen
      ? 'flat'
      : (delta.value > 0) === (delta.goodWhen === 'up')
        ? 'good'
        : 'bad';
  const showStateIcon = state !== 'neutral' && state !== 'accent';
  const clickable = Boolean(onClick);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    rest.onKeyDown?.(event);
    if (!clickable || event.defaultPrevented) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick?.();
    }
  };

  return (
    <div
      className={cx(
        styles.kpi,
        surface && styles.surface,
        orientation === 'vertical' && styles.stacked,
        size === 'lg' && styles.lg,
        clickable && styles.clickable,
        className,
      )}
      title={`${label}: ${shown}${unit ? ` ${unit}` : ''}`}
      {...rest}
      // Applied after the spread, so a passed role or tabIndex can't break a clickable KPI.
      role={clickable ? 'button' : rest.role}
      tabIndex={clickable ? 0 : rest.tabIndex}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <div className={cx(styles.container, styles[state])}>
        <span className={styles.label}>
          {showStateIcon && (
            <Icon
              name={statusIcon[state]}
              size="sm"
              className={styles.stateIcon}
              // The icon shape carries the state; name it unless the words are shown.
              label={stateLabel ? undefined : stateNames[state]}
            />
          )}
          <span className={styles.labelText}>{label}</span>
        </span>
        <span className={styles.valueContainer}>
          <span className={styles.value}>{shown}</span>
          {unit && <span className={styles.unit}>{unit}</span>}
        </span>
      </div>
      {(stateLabel || delta) && (
        <div className={styles.meta}>
          {stateLabel && <span className={styles.stateLabel}>{stateLabel}</span>}
          {delta && (
            <span className={cx(styles.delta, styles[`delta-${deltaTone}`])}>
              <Icon
                name={delta.value > 0 ? 'trend-upward' : delta.value < 0 ? 'trend-downward' : 'trend-sideways'}
                size="sm"
              />
              <span className={styles.deltaValue}>{formatDelta(delta.value, delta.unit, delta.decimals ?? 1)}</span>
              <span className={styles.period}>{delta.period}</span>
            </span>
          )}
        </div>
      )}
      {trend && <div className={styles.trend}>{trend}</div>}
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
