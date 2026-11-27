import { useId } from 'react';
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Field, fieldMessage } from '../Field/Field';
import type { FieldMessageProps } from '../Field/Field';
import styles from './Slider.module.css';

export interface SliderProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange'>,
    FieldMessageProps {
  label?: ReactNode;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Formats the value shown next to the label (and read out). */
  formatValue?: (value: number) => string;
  /** Labels under the track at the ends. */
  showLimits?: boolean;
  /** Fill the track from the reference point to the value (iX trace). Default true. */
  trace?: boolean;
  /** Where the fill starts (iX traceReference). Default: min. A marker shows it when it's inside the range. */
  traceReference?: number;
  /** Values to mark on the track with dots (iX marker). */
  marker?: number[];
}

/** Picks a value from a continuous or stepped range (iX slider). */
export function Slider({
  label,
  value,
  defaultValue,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  formatValue = String,
  showLimits,
  trace = true,
  traceReference,
  marker,
  className,
  id,
  disabled,
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
  ...rest
}: SliderProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const messages = { helperText, invalidText, warningText, infoText, validText };
  const { state, text } = fieldMessage(messages);
  const [current, setCurrent] = useControllableState(value, defaultValue ?? min, onChange);
  const range = max - min;
  const toFraction = (v: number) => (range > 0 ? Math.min(1, Math.max(0, (v - min) / range)) : 0);
  const valueFraction = toFraction(current);
  const reference = traceReference ?? min;
  const referenceFraction = toFraction(reference);
  const showReference = trace && referenceFraction !== valueFraction && reference > min && reference < max;
  const traceStart = trace ? Math.min(referenceFraction, valueFraction) : 0;
  const traceEnd = trace ? Math.max(referenceFraction, valueFraction) : 0;
  const isActive = (m: number) => {
    const f = toFraction(m);
    return trace && f >= traceStart && f <= traceEnd;
  };

  return (
    <Field
      label={label}
      labelEnd={
        label && (
          <output htmlFor={inputId} className={styles.output}>
            {formatValue(current)}
          </output>
        )
      }
      htmlFor={inputId}
      messageId={messageId}
      className={className}
      {...messages}
    >
      <div
        className={cx(
          styles.container,
          disabled && styles.disabled,
          !disabled && state === 'invalid' && styles.invalid,
          !disabled && state === 'warning' && styles.warning,
          !disabled && state === 'info' && styles.info,
        )}
      >
        <div
          className={cx(styles.slider, traceEnd > traceStart && styles.valueFill, showReference && styles.reference)}
          style={
            {
              '--value': valueFraction,
              '--trace-reference': referenceFraction,
              '--trace-start': traceStart,
              '--trace-end': traceEnd,
            } as CSSProperties
          }
        >
          <div className={styles.track} />
          {marker && marker.length > 0 && (
            <div className={styles.ticks} aria-hidden="true">
              {marker
                .filter((m) => m >= min && m <= max)
                .map((m) => {
                  const f = toFraction(m);
                  return (
                    <span
                      key={m}
                      className={cx(
                        styles.tick,
                        isActive(m) && styles.tickActive,
                        f === 0 && styles.tickAtMin,
                        f === 1 && styles.tickAtMax,
                      )}
                      style={{ '--tick-value': f } as CSSProperties}
                    />
                  );
                })}
            </div>
          )}
          <input
            id={inputId}
            type="range"
            min={min}
            max={max}
            step={step}
            value={current}
            disabled={disabled}
            aria-valuetext={formatValue(current)}
            aria-invalid={state === 'invalid' || undefined}
            aria-describedby={text ? messageId : undefined}
            className={styles.input}
            onChange={(event) => setCurrent(Number(event.target.value))}
            {...rest}
          />
        </div>
      </div>
      {showLimits && (
        <span className={styles.limits} aria-hidden="true">
          <span>{formatValue(min)}</span>
          <span>{formatValue(max)}</span>
        </span>
      )}
    </Field>
  );
}
