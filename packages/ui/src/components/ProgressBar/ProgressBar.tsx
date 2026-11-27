import { useId } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './ProgressBar.module.css';

/**
 * Status of the bar. iX statuses: `base` (= `accent`), `success`, `information`, `warning`,
 * `error` (= `danger`) and `paused`; `caution`, `critical` and `neutral` follow the same pattern.
 */
export type ProgressStatus =
  | 'accent'
  | 'base'
  | 'success'
  | 'information'
  | 'caution'
  | 'warning'
  | 'danger'
  | 'error'
  | 'critical'
  | 'neutral'
  | 'paused';

export type ProgressSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface ProgressBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  value: number;
  min?: number;
  max?: number;
  /** Visible label above the bar; also its accessible name. */
  label?: ReactNode;
  /** Accessible name when there is no visible label. */
  'aria-label'?: string;
  /**
   * Text next to the bar (iX slot: right of a linear bar, inside a lg/xl circle, right of a small
   * circle), e.g. "72 %". Pass `true` for the percentage.
   */
  valueText?: ReactNode | true;
  /** The fill carries severity; the helper text gets the matching status icon. */
  status?: ProgressStatus;
  /**
   * Linear bar height: xs 2px, sm 4px, md 8px (default), lg 16px, xl 24px.
   * Circle diameter: xs 16px, sm 20px, md 32px, lg 48px, xl 64px.
   */
  size?: ProgressSize;
  /** Text below the bar, with the status icon. */
  helperText?: ReactNode;
  /** iX progress indicator type. */
  type?: 'linear' | 'circular';
  /** Alignment of the helper text (and of the circle). */
  textAlignment?: 'left' | 'center' | 'right';
}

type Look = 'base' | 'success' | 'information' | 'caution' | 'warning' | 'error' | 'critical' | 'neutral' | 'paused';

const looks: Record<ProgressStatus, Look> = {
  accent: 'base',
  base: 'base',
  success: 'success',
  information: 'information',
  caution: 'caution',
  warning: 'warning',
  danger: 'error',
  error: 'error',
  critical: 'critical',
  neutral: 'neutral',
  paused: 'paused',
};

const helperIcons: Partial<Record<Look, IconName>> = {
  success: 'success',
  information: 'info',
  caution: 'warning-rhomb',
  warning: 'warning',
  error: 'error',
  critical: 'warning-octagon',
  paused: 'circle-pause',
};

const circleSizes: Record<ProgressSize, number> = { xs: 16, sm: 20, md: 32, lg: 48, xl: 64 };

/** iX circular progress: a 3px ring drawn from the top, clockwise. */
function Circle({ percent, size }: { percent: number; size: ProgressSize }) {
  const px = circleSizes[size];
  const radius = px / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = Math.round(circumference * ((100 - percent) / 100));
  return (
    <svg
      className={styles.circle}
      width={px}
      height={px}
      viewBox={`${-px * 0.125} ${-px * 0.125} ${px * 1.25} ${px * 1.25}`}
      aria-hidden="true"
      focusable="false"
    >
      <circle className={styles.circleTrack} r={radius} cx={radius} cy={radius} fill="transparent" strokeWidth={3} />
      {offset < circumference && (
        <circle
          className={styles.circleProgress}
          r={radius}
          cx={radius}
          cy={radius}
          fill="transparent"
          strokeWidth={3}
          strokeDasharray={`${circumference}px`}
          strokeDashoffset={`${offset}px`}
        />
      )}
    </svg>
  );
}

/** Shows how far along something is, or how full (a meter): the iX progress indicator, linear or circular. */
export function ProgressBar({
  value,
  min = 0,
  max = 100,
  label,
  valueText,
  status = 'accent',
  size = 'md',
  helperText,
  type = 'linear',
  textAlignment = 'left',
  className,
  'aria-label': ariaLabelProp,
  ...rest
}: ProgressBarProps) {
  const labelId = useId();
  const percent = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  const shownValue = valueText === true ? `${Math.round(percent)} %` : valueText;
  const look = looks[status];
  const helperIcon = helperIcons[look];
  const ariaLabel = ariaLabelProp ?? (typeof label === 'string' ? label : undefined);
  const hasValue = shownValue !== undefined && shownValue !== null && shownValue !== false && shownValue !== '';
  const insideCircle = type === 'circular' && (size === 'lg' || size === 'xl');

  const progressProps = {
    role: 'progressbar',
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': value,
    'aria-label': ariaLabel,
    'aria-labelledby': !ariaLabel && label ? labelId : undefined,
    'aria-valuetext': typeof shownValue === 'string' ? shownValue : undefined,
  } as const;

  return (
    <div
      className={cx(styles.root, styles[type], styles[size], styles[look], styles[`align-${textAlignment}`], className)}
      {...rest}
    >
      {label && (
        <span id={labelId} className={styles.label}>
          {label}
        </span>
      )}
      <div className={styles.container}>
        {type === 'linear' ? (
          <>
            <div className={styles.track} {...progressProps}>
              <div className={styles.bar} style={{ width: `${percent}%` }} />
            </div>
            {hasValue && <span className={styles.slot}>{shownValue}</span>}
          </>
        ) : (
          <>
            <span className={styles.circleWrap} {...progressProps}>
              <Circle percent={percent} size={size} />
              {insideCircle && hasValue && (
                <span className={styles.inside}>{shownValue}</span>
              )}
            </span>
            {!insideCircle && hasValue && <span className={styles.slot}>{shownValue}</span>}
          </>
        )}
      </div>
      {helperText && (
        <div className={styles.helper}>
          {helperIcon && <Icon name={helperIcon} size="sm" className={styles.helperIcon} />}
          <span className={styles.helperTextContent}>{helperText}</span>
        </div>
      )}
    </div>
  );
}
