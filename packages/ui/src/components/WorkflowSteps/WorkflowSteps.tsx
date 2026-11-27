import { Children, createContext, isValidElement, useContext } from 'react';
import type { HTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './WorkflowSteps.module.css';

export type WorkflowStepStatus = 'open' | 'done' | 'success' | 'warning' | 'error';

interface StepsContextValue {
  vertical: boolean;
  clickable: boolean;
  selectedIndex: number;
  count: number;
  select: (index: number) => void;
}

const StepsContext = createContext<StepsContextValue | null>(null);
const StepIndexContext = createContext<number | undefined>(undefined);

const STATUS_ICON: Record<WorkflowStepStatus, IconName> = {
  open: 'circle',
  done: 'circle-filled',
  success: 'success',
  warning: 'warning',
  error: 'error',
};

const STATUS_LABEL: Record<WorkflowStepStatus, string> = {
  open: 'Open',
  done: 'Done',
  success: 'Success',
  warning: 'Warning',
  error: 'Error',
};

/* ------------------------------------------------------------------------------------------------
 * WorkflowStep (ix-workflow-step)
 * ---------------------------------------------------------------------------------------------- */

export interface WorkflowStepProps extends Omit<HTMLAttributes<HTMLLIElement>, 'children' | 'onClick'> {
  /** open (iX default), done, success, warning or error: sets the icon and the connector color. */
  status?: WorkflowStepStatus;
  /** Current step. Inside WorkflowSteps it follows `selectedIndex` unless set here. */
  selected?: boolean;
  disabled?: boolean;
  /** The step can be pressed. Inside WorkflowSteps it follows the steps' `clickable` unless set here. */
  clickable?: boolean;
  /** Vertical layout. Inside WorkflowSteps it follows the steps' `vertical`. */
  vertical?: boolean;
  /** Replaces the status icon (iX `custom-icon` slot). */
  customIcon?: ReactNode;
  /** Pressed (only when clickable and not disabled). */
  onClick?: () => void;
  /** Accessible name of the status icon (default: the status, e.g. "Done"). */
  statusLabel?: string;
  /** Step label. */
  children?: ReactNode;
  ref?: Ref<HTMLLIElement>;
}

/** One step of a workflow (iX ix-workflow-step): status icon on the connector line, label below. */
export function WorkflowStep({
  status = 'open',
  selected: selectedProp,
  disabled = false,
  clickable: clickableProp,
  vertical: verticalProp,
  customIcon,
  onClick,
  statusLabel,
  children,
  className,
  ref,
  ...rest
}: WorkflowStepProps) {
  const steps = useContext(StepsContext);
  const position = useContext(StepIndexContext);
  const vertical = verticalProp ?? steps?.vertical ?? false;
  const clickable = clickableProp ?? steps?.clickable ?? false;
  const selected = selectedProp ?? (steps !== null && position !== undefined && steps.selectedIndex === position);
  const interactive = clickable && !disabled;

  let place: 'first' | 'last' | 'single' | undefined;
  if (steps && position !== undefined) {
    if (steps.count === 1) place = 'single';
    else if (position === 0) place = 'first';
    else if (position === steps.count - 1) place = 'last';
  }

  const press = () => {
    if (!interactive) return;
    onClick?.();
    if (steps && position !== undefined) steps.select(position);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      press();
    }
  };

  const icon = status === 'open' && selected ? 'circle-dot' : STATUS_ICON[status];
  const iconLabel = statusLabel ?? (status === 'open' && selected ? 'Current' : STATUS_LABEL[status]);

  return (
    <li ref={ref} className={cx(styles.host, vertical && styles.hostVertical, className)} {...rest}>
      <div
        role={clickable ? 'button' : undefined}
        tabIndex={interactive ? 0 : -1}
        aria-disabled={disabled || undefined}
        aria-current={selected ? 'step' : undefined}
        className={cx(
          styles.step,
          selected && styles.selected,
          vertical && styles.vertical,
          disabled && styles.disabled,
          interactive && styles.clickable,
        )}
        onClick={press}
        onKeyDown={onKeyDown}
      >
        <div className={styles.wrapper}>
          <div className={cx(styles.line, selected && styles.selected, styles[status], place && styles[place])} />
          <div className={styles.iconWrapper}>
            {customIcon ?? (
              <>
                <Icon name={status === 'warning' ? 'triangle-filled' : 'circle-filled'} size="lg" className={styles.mask} />
                <Icon name={icon} size="lg" label={iconLabel} className={cx(styles.statusIcon, styles[status])} />
              </>
            )}
          </div>
        </div>
        <div className={styles.text}>{children}</div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------------------------------------
 * WorkflowSteps (ix-workflow-steps)
 * ---------------------------------------------------------------------------------------------- */

export interface WorkflowStepsProps extends Omit<HTMLAttributes<HTMLOListElement>, 'children'> {
  /** Steps stacked top to bottom. */
  vertical?: boolean;
  /** Steps can be pressed to select them. */
  clickable?: boolean;
  /** The current step (controlled). iX default 0. */
  selectedIndex?: number;
  defaultSelectedIndex?: number;
  /** A step was pressed (iX `stepSelected`). */
  onStepSelected?: (index: number) => void;
  /** WorkflowStep elements. */
  children?: ReactNode;
  ref?: Ref<HTMLOListElement>;
}

/**
 * The steps of a workflow and where the user is (iX ix-workflow-steps): 192 px steps joined by a
 * 2 px line, each with a status icon. Horizontal or vertical; optionally clickable.
 */
export function WorkflowSteps({
  vertical = false,
  clickable = false,
  selectedIndex,
  defaultSelectedIndex = 0,
  onStepSelected,
  children,
  className,
  ref,
  ...rest
}: WorkflowStepsProps) {
  const [selected, setSelected] = useControllableState(selectedIndex, defaultSelectedIndex, onStepSelected);
  const steps = Children.toArray(children).filter((child) => isValidElement(child) && child.type === WorkflowStep);
  let index = 0;
  const content = Children.map(children, (child) => {
    if (isValidElement(child) && child.type === WorkflowStep) {
      const position = index++;
      return <StepIndexContext.Provider value={position}>{child}</StepIndexContext.Provider>;
    }
    return child;
  });
  return (
    <StepsContext.Provider value={{ vertical, clickable, selectedIndex: selected, count: steps.length, select: setSelected }}>
      <ol ref={ref} className={cx(styles.steps, vertical && styles.stepsVertical, className)} {...rest}>
        {content}
      </ol>
    </StepsContext.Provider>
  );
}
