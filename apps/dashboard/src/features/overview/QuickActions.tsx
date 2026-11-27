import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ActionCard, Grid, Section } from '@ixa/ui';
import { useActiveAlarms } from '../../hooks/useActiveAlarms';
import { WorkOrderModal } from '../maintenance/WorkOrderModal';

/** iX action cards for the jobs people start from the overview. */
export function QuickActions() {
  const navigate = useNavigate();
  const { alarms } = useActiveAlarms();
  const [creating, setCreating] = useState(false);
  return (
    <Section title="Quick actions">
      <Grid columns={{ base: 1, sm: 2, xl: 4 }} gap={60}>
        <ActionCard fill icon="add" heading="New work order" subheading="Plan a repair or check" onClick={() => setCreating(true)} />
        <ActionCard
          fill
          icon="alarm-bell"
          variant={alarms.length ? 'warning' : undefined}
          heading={alarms.length ? `Review ${alarms.length} alarms` : 'Review alarms'}
          subheading={alarms.length ? 'Acknowledge what you have seen' : 'No active alarms'}
          onClick={() => navigate('/alarms')}
        />
        <ActionCard fill icon="electrical-energy" heading="Energy report" subheading="Use, cost and peaks by line" onClick={() => navigate('/energy')} />
        <ActionCard fill icon="cogwheel" heading="Settings" subheading="Units, refresh and notifications" onClick={() => navigate('/settings')} />
      </Grid>
      <WorkOrderModal open={creating} onClose={() => setCreating(false)} />
    </Section>
  );
}
