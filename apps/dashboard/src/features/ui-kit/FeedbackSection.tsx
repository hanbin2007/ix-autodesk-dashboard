import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  Drawer,
  Grid,
  Input,
  KeyValueList,
  LineChart,
  MessageBar,
  Modal,
  RadioGroup,
  Radio,
  Section,
  Select,
  Stack,
  StatusLabel,
  Toggle,
  useToast,
} from '@ixa/ui';
import type { ModalSize, ToastType } from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import { hours, outputLine3 } from './sampleData';
import styles from './UiKitPage.module.css';

const toastSamples: Array<{ type: ToastType; title: string; message: string }> = [
  { type: 'base', title: 'Shift handover', message: 'Shift C starts at 22:00.' },
  { type: 'information', title: 'Export started', message: 'The report is ready in about a minute.' },
  { type: 'success', title: 'Saved', message: 'Line 3 setpoints are updated.' },
  { type: 'caution', title: 'Slow cycle', message: 'Transfer robot on Line 1 is 8 % slower.' },
  { type: 'warning', title: 'Overheating', message: 'Spindle M-204 is at 73.5 °C.' },
  { type: 'danger', title: 'Fault', message: 'Weld cell B stopped with fault 2117.' },
  { type: 'critical', title: 'Pressure loss', message: 'Compressed air below 5.2 bar.' },
  { type: 'error', title: 'Upload failed', message: 'Check the connection and try again.' },
];

const modalSizes: Array<{ value: ModalSize; label: string }> = [
  { value: '360', label: '360 px' },
  { value: '480', label: '480 px' },
  { value: '600', label: '600 px' },
  { value: '720', label: '720 px' },
  { value: '840', label: '840 px' },
  { value: 'full-width', label: 'Full width' },
  { value: 'full-screen', label: 'Full screen' },
];

export function FeedbackSection() {
  const toast = useToast();
  const [showBar, setShowBar] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [asset, setAsset] = useState<string | null>(null);
  const [priority, setPriority] = useState('medium');
  const [submitted, setSubmitted] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [modalSize, setModalSize] = useState<ModalSize>('480');
  const [centered, setCentered] = useState(false);
  const [withIcon, setWithIcon] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [ackOpen, setAckOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const titleError = submitted && !title.trim() ? 'Enter a title.' : undefined;
  const assetError = submitted && !asset ? 'Choose an asset.' : undefined;
  const sizeLabel = modalSizes.find((s) => s.value === modalSize)?.label ?? modalSize;

  const openModal = () => {
    setTitle('');
    setAsset(null);
    setPriority('medium');
    setSubmitted(false);
    setModalOpen(true);
  };

  const submit = () => {
    setSubmitted(true);
    if (!title.trim() || !asset) return;
    setModalOpen(false);
    toast.show({ title: 'Work order created', message: `${title.trim()} · ${priority} priority`, type: 'success' });
  };

  const confirmDelete = () => {
    setDeleting(true);
    window.setTimeout(() => {
      setDeleting(false);
      setConfirmOpen(false);
      toast.show({
        title: 'Work order deleted',
        type: 'information',
        action: { label: 'Undo', onClick: () => toast.show({ title: 'Work order restored', type: 'success' }) },
      });
    }, 800);
  };

  return (
    <Section title="Feedback and overlays" description="Message bars persist, toasts confirm and fade, dialogs ask.">
      <Demo title="Message bar" description="Persistent messages across a page or section, matched to severity.">
        <Stack gap={40}>
          {showBar ? (
            <MessageBar
              type="information"
              title="Planned maintenance"
              onClose={() => setShowBar(false)}
              action={
                <Button size="sm" variant="secondary" onClick={() => toast.show({ title: 'Maintenance plan', message: 'Line 4, Saturday 06:00–14:00.' })}>
                  View plan
                </Button>
              }
            >
              Line 4 stops Saturday 06:00–14:00. Orders move to Line 2.
            </MessageBar>
          ) : (
            <DemoRow>
              <Button size="sm" variant="tertiary" icon="undo" onClick={() => setShowBar(true)}>
                Show the closed message again
              </Button>
            </DemoRow>
          )}
          <MessageBar type="success">Sync complete. All 214 devices report values.</MessageBar>
          <MessageBar type="caution">Transfer robot · Slow cycle · 10:12</MessageBar>
          <MessageBar type="warning">Spindle M-204 · Temperature above 65 °C · 10:31</MessageBar>
          <MessageBar type="danger" title="Weld cell B stopped">
            Fault 2117 at 10:36. Reset the cell after checking the wire feed.
          </MessageBar>
          <MessageBar type="critical" title="Compressed air pressure loss">
            Utilities · below 5.2 bar · 10:41. Lines 1–3 will stop within 10 minutes.
          </MessageBar>
          <MessageBar type="error" title="Historian not reachable">
            Values since 10:20 are kept on the gateway and sent when the connection is back.
          </MessageBar>
          <MessageBar type="accent">New: energy per unit is now on the overview page.</MessageBar>
          <MessageBar type="neutral">Values are shown in the plant's local time (UTC+8).</MessageBar>
        </Stack>
      </Demo>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Toast" description="Short results of an action. Hover to keep one open.">
          <DemoRow label="Types">
            {toastSamples.map((sample) => (
              <Button
                key={sample.type}
                size="sm"
                variant="secondary"
                onClick={() => toast.show({ title: sample.title, message: sample.message, type: sample.type })}
              >
                {sample.type}
              </Button>
            ))}
          </DemoRow>
          <DemoRow label="Options">
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => toast.show({ title: 'Report sent', message: 'Shift report went to 4 people.', type: 'base', hideIcon: true })}
            >
              No icon
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => toast.show({ title: 'Work order WO-1044', message: 'Assigned to the Line 3 team.', type: 'base', icon: 'maintenance' })}
            >
              Own icon
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() =>
                toast.show({
                  title: 'Alarm acknowledged',
                  message: 'Spindle M-204 · Above 65 °C.',
                  type: 'success',
                  action: { label: 'Undo', onClick: () => toast.show({ title: 'Alarm is active again', type: 'warning' }) },
                })
              }
            >
              With action
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => toast.show({ title: 'Stays open', message: 'This one waits until you close it.', duration: 0 })}
            >
              Persistent
            </Button>
          </DemoRow>
        </Demo>

        <Demo title="Modal, confirm dialog and drawer" description="Focus stays inside; Escape closes; focus returns.">
          <DemoRow label="Dialogs">
            <Button icon="add" onClick={openModal}>
              New work order…
            </Button>
            <Button variant="danger-secondary" icon="trashcan" onClick={() => setConfirmOpen(true)}>
              Delete work order
            </Button>
            <Button variant="secondary" icon="single-check" onClick={() => setAckOpen(true)}>
              Acknowledge alarms
            </Button>
            <Button variant="secondary" icon="open-external" onClick={() => setDrawerOpen(true)}>
              Open asset details
            </Button>
          </DemoRow>
          <DemoRow label="Modal size">
            <Select<ModalSize>
              aria-label="Modal size"
              size="sm"
              width={160}
              value={modalSize}
              onChange={(size) => size && setModalSize(size)}
              options={modalSizes}
            />
          </DemoRow>
          <DemoRow label="Options">
            <Toggle label="Centered" checked={centered} onChange={setCentered} />
            <Toggle label="Icon" checked={withIcon} onChange={setWithIcon} />
            <Button variant="secondary" onClick={() => setSizeOpen(true)}>
              Open {sizeLabel.toLowerCase()} dialog
            </Button>
          </DemoRow>
        </Demo>
      </Grid>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New work order"
        description="The order goes to the maintenance team of the asset's line."
        closeOnBackdrop={false}
        onSubmit={submit}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create order</Button>
          </>
        }
      >
        <Stack gap={60}>
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} invalidText={titleError} />
          <Select
            label="Asset"
            required
            value={asset}
            onChange={setAsset}
            placeholder="Choose an asset"
            invalidText={assetError}
            options={[
              { value: 'M-204', label: 'M-204 Spindle motor' },
              { value: 'M-206', label: 'M-206 Weld cell B' },
              { value: 'M-211', label: 'M-211 Air compressor' },
            ]}
          />
          <RadioGroup label="Priority" value={priority} onChange={setPriority} orientation="horizontal">
            <Radio value="low" label="Low" />
            <Radio value="medium" label="Medium" />
            <Radio value="high" label="High" />
          </RadioGroup>
        </Stack>
      </Modal>

      <Modal
        open={sizeOpen}
        onClose={() => setSizeOpen(false)}
        size={modalSize}
        centered={centered}
        icon={withIcon ? 'info' : undefined}
        iconColor="--si-sys-color-text-information"
        title="Shift report for Line 3"
        description={`size="${modalSize}"${centered ? ', centered' : ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSizeOpen(false)}>
              Close
            </Button>
            <Button
              icon="download"
              onClick={() => {
                setSizeOpen(false);
                toast.show({ title: 'Download started', message: 'Line 3 shift report.', type: 'success' });
              }}
            >
              Download report
            </Button>
          </>
        }
      >
        <KeyValueList
          labelPosition="left"
          items={[
            { label: 'Output', value: '1,284 units' },
            { label: 'OEE', value: '79.1 %' },
            { label: 'Energy', value: '1,106 kWh' },
            { label: 'Unplanned stops', value: '37 min' },
          ]}
        />
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete work order WO-1043?"
        confirmLabel="Delete"
        confirmVariant="danger-primary"
        icon="warning"
        iconColor="--si-sys-color-text-warning"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
      >
        The order and its 3 comments are removed for everyone.
      </ConfirmDialog>

      <ConfirmDialog
        open={ackOpen}
        title="Acknowledge 4 alarms on Line 3?"
        confirmLabel="Acknowledge 4 alarms"
        icon="question"
        iconColor="--si-sys-color-text-information"
        onConfirm={() => {
          setAckOpen(false);
          toast.show({ title: 'Alarms acknowledged', message: '4 alarms on Line 3.', type: 'success' });
        }}
        onCancel={() => setAckOpen(false)}
      >
        They stay in the list until the values are back in range.
      </ConfirmDialog>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        icon="drive"
        title="M-204 Spindle motor"
        subtitle="Line 3 · Assembly"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Close
            </Button>
            <Button
              icon="maintenance"
              onClick={() => {
                setDrawerOpen(false);
                openModal();
              }}
            >
              Create work order
            </Button>
          </>
        }
      >
        <Stack gap={80}>
          <StatusLabel status="warning">Overheating since 10:31</StatusLabel>
          <KeyValueList
            items={[
              { label: 'Temperature', value: '73.5 °C' },
              { label: 'Power', value: '18.7 kW' },
              { label: 'Speed', value: '2,950 rpm' },
              { label: 'Next service', value: 'Dec 4' },
            ]}
          />
          <div>
            <h3 className={`typography-h5 ${styles.drawerHeading}`}>Output today</h3>
            <LineChart
              aria-label="Line 3 output per hour today"
              categories={hours}
              series={[{ id: 'line-3', label: 'Line 3', values: outputLine3 }]}
              valueFormat={(v) => `${v} units`}
              height={180}
              area
            />
          </div>
        </Stack>
      </Drawer>
    </Section>
  );
}
