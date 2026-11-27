import { useNavigate } from 'react-router';
import { Avatar, Badge, IconButton, Menu, Text, formatRelative, useToast } from '@ixa/ui';
import type { MenuEntry } from '@ixa/ui';
import { useActiveAlarms } from '../../hooks/useActiveAlarms';
import { useReferenceData } from '../../hooks/useReferenceData';
import { severityMeta } from '../../lib/domain';
import styles from './HeaderActions.module.css';

/** Notifications and the user menu, right of the header (the theme toggle lives in the iX menu). */
export function HeaderActions() {
  const navigate = useNavigate();
  const toast = useToast();
  const { alarms } = useActiveAlarms();
  const { currentUser } = useReferenceData();

  const alarmItems: MenuEntry[] =
    alarms.length === 0
      ? [{ id: 'none', label: 'No active alarms', icon: 'success', disabled: true }]
      : [
          ...alarms.slice(0, 5).map<MenuEntry>((alarm) => ({
            id: alarm.id,
            label: `${alarm.assetId} · ${alarm.message}`,
            description: `${severityMeta[alarm.severity].label} · ${formatRelative(new Date(alarm.raisedAt))}`,
            icon: alarm.severity === 'critical' ? 'warning-octagon' : alarm.severity === 'danger' ? 'alarm' : 'warning',
            onSelect: () => navigate(`/alarms?focus=${alarm.id}`),
          })),
          { type: 'divider', id: 'd1' },
          { id: 'all', label: `View all ${alarms.length} active alarms`, href: '/alarms' },
        ];

  const userItems: MenuEntry[] = [
    { id: 'settings', label: 'Settings', icon: 'cogwheel', href: '/settings' },
    { id: 'components', label: 'Design system components', icon: 'tiles', href: '/components' },
    { type: 'divider', id: 'd1' },
    {
      id: 'sign-out',
      label: 'Sign out',
      icon: 'log-out',
      onSelect: () => toast.show({ title: 'Demo mode', message: 'Sign-in is not part of this demo.', type: 'information' }),
    },
  ];

  return (
    <div className={styles.actions}>
      <Menu
        aria-label="Active alarms"
        placement="bottom-end"
        minWidth={320}
        items={alarmItems}
        trigger={(props) => (
          <span className={styles.badgeHost}>
            <IconButton
              {...props}
              icon="notification"
              label={alarms.length ? `Notifications, ${alarms.length} active alarms` : 'Notifications'}
              variant="subtle"
            />
            {alarms.length > 0 && (
              <Badge type="counter" variant="danger" className={styles.counter} aria-hidden="true">
                {alarms.length}
              </Badge>
            )}
          </span>
        )}
      />
      <Menu
        aria-label="Account"
        placement="bottom-end"
        minWidth={240}
        items={userItems}
        header={
          <div className={styles.user}>
            <Text variant="body-sbold">{currentUser.name}</Text>
            <Text variant="body-sm" tone="secondary">
              {currentUser.role}
            </Text>
          </div>
        }
        trigger={(props) => (
          <button {...props} type="button" className={styles.avatarButton} aria-label={`Account: ${currentUser.name}`}>
            <Avatar name={currentUser.name} size="xs" aria-hidden="true" role={undefined} />
          </button>
        )}
      />
    </div>
  );
}
