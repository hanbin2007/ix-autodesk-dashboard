import { useEffect, useRef, useState } from 'react';
import { Button, Grid, Input, Modal, SegmentedControl, Select, Stack, Textarea, useToast } from '@ixa/ui';
import type { NewWorkOrder, WorkOrderPriority } from '../../data/types';
import { useReferenceData } from '../../hooks/useReferenceData';
import { priorityMeta } from '../../lib/domain';
import { api, today } from '../../services/api';
import styles from './Maintenance.module.css';

interface WorkOrderModalProps {
  open: boolean;
  onClose: () => void;
  /** Pre-selects the asset (when opened from an asset). */
  defaultAssetId?: string;
}

type Errors = Partial<Record<keyof NewWorkOrder, string>>;

const priorityOptions = (['low', 'medium', 'high'] as const).map((p) => ({ value: p, label: priorityMeta[p].label }));

const empty = (assetId = ''): NewWorkOrder => ({
  title: '',
  assetId,
  priority: 'medium',
  assigneeId: '',
  dueDate: today(),
  description: '',
});

/** Checks a work order; `known` lists the asset and person ids that exist. */
export function validateWorkOrder(form: NewWorkOrder, known?: { assetIds: string[]; personIds: string[] }): Errors {
  const errors: Errors = {};
  if (form.title.trim().length < 4) errors.title = 'Enter a title of at least 4 characters.';
  if (!form.assetId) errors.assetId = 'Select the asset to work on.';
  else if (known && !known.assetIds.includes(form.assetId)) errors.assetId = 'This asset does not exist. Select one from the list.';
  if (!form.assigneeId) errors.assigneeId = 'Select who does the work.';
  else if (known && !known.personIds.includes(form.assigneeId)) errors.assigneeId = 'Select a person from the list.';
  if (!form.dueDate) errors.dueDate = 'Enter a due date.';
  else if (form.dueDate < today()) errors.dueDate = 'The due date is in the past. Choose today or later.';
  return errors;
}

/** Creates a work order. Errors show after the first submit, then update as the user types. */
export function WorkOrderModal({ open, onClose, defaultAssetId }: WorkOrderModalProps) {
  const toast = useToast();
  const { assets, people } = useReferenceData();
  const assetOptions = assets.map((a) => ({ value: a.id, label: `${a.id} · ${a.name}` }));
  const peopleOptions = people.map((p) => ({ value: p.id, label: p.name, description: p.role }));
  const [form, setForm] = useState<NewWorkOrder>(() => empty(defaultAssetId));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  // Each opening of the form gets a number; a save that finishes after the form was closed (or
  // reopened) must not close the new form.
  const session = useRef(0);
  const known = { assetIds: assets.map((a) => a.id), personIds: people.map((p) => p.id) };

  useEffect(() => {
    session.current++;
    if (open) {
      setForm(empty(defaultAssetId));
      setSubmitted(false);
      setSaving(false);
    }
  }, [open, defaultAssetId]);

  const errors = submitted ? validateWorkOrder(form, known) : {};
  const set = <K extends keyof NewWorkOrder>(key: K, value: NewWorkOrder[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    setSubmitted(true);
    if (Object.keys(validateWorkOrder(form, known)).length > 0) return;
    const mine = session.current;
    setSaving(true);
    try {
      const order = await api.createWorkOrder({ ...form, title: form.title.trim(), description: form.description.trim() });
      toast.show({ title: 'Work order created', message: `${order.id} · ${order.title}`, type: 'success' });
      if (mine === session.current) onClose();
    } catch {
      toast.show({ title: 'Not saved', message: 'The work order could not be created. Try again.', type: 'error' });
    } finally {
      if (mine === session.current) setSaving(false);
    }
  };

  // While saving, the form can't be dismissed (Escape, close button, Cancel all wait).
  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal
      size="600"
      open={open}
      onClose={close}
      title="New work order"
      description="Describe the job; the assignee sees it in their list."
      closeOnBackdrop={false}
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Create work order
          </Button>
        </>
      }
    >
      <Stack gap={60}>
        <Input
          label="Title"
          required
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          invalidText={errors.title}
          placeholder="Replace spindle bearing"
          maxLength={80}
        />
        <Grid columns={{ base: 1, sm: 2 }} gap={60}>
          <Select
            label="Asset"
            required
            options={assetOptions}
            value={form.assetId || null}
            onChange={(v) => set('assetId', v ?? '')}
            invalidText={errors.assetId}
            placeholder="Select an asset"
          />
          <Select
            label="Assignee"
            required
            options={peopleOptions}
            value={form.assigneeId || null}
            onChange={(v) => set('assigneeId', v ?? '')}
            invalidText={errors.assigneeId}
            placeholder="Select a person"
          />
        </Grid>
        <Grid columns={{ base: 1, sm: 2 }} gap={60}>
          <div className={styles.field}>
            <span className={styles.fieldLabel} aria-hidden="true">
              Priority
            </span>
            <SegmentedControl<WorkOrderPriority>
              aria-label="Priority"
              options={priorityOptions}
              value={form.priority}
              onChange={(v) => set('priority', v)}
            />
          </div>
          <Input
            label="Due date"
            type="date"
            required
            min={today()}
            value={form.dueDate}
            onChange={(e) => set('dueDate', e.target.value)}
            invalidText={errors.dueDate}
          />
        </Grid>
        <Textarea
          label="Description"
          rows={4}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          helperText="What is wrong, and what to check or replace."
          maxLength={500}
        />
      </Stack>
    </Modal>
  );
}
