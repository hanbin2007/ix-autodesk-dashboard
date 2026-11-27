import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../data/db';
import { validateWorkOrder } from '../features/maintenance/WorkOrderModal';
import { toCsv } from '../lib/csv';
import { daysUntil, formatTemperature } from '../lib/domain';
import { api, apiConfig, scopeLines, today } from './api';
import { changes } from './changes';

beforeEach(() => {
  apiConfig.latency = [0, 0];
  db.reset();
});

describe('api', () => {
  it('acknowledges active alarms and records who did it', async () => {
    const active = await api.getAlarms({ state: 'active' });
    expect(active.length).toBeGreaterThan(0);
    const count = await api.acknowledgeAlarms([active[0]!.id]);
    expect(count).toBe(1);
    const after = await api.getAlarms({ state: 'active' });
    expect(after).toHaveLength(active.length - 1);
    const alarm = (await api.getAlarms()).find((a) => a.id === active[0]!.id)!;
    expect(alarm.state).toBe('acknowledged');
    expect(alarm.acknowledgedBy).toBeTruthy();
  });

  it('does not count alarms that were already acknowledged', async () => {
    const acknowledged = await api.getAlarms({ state: 'acknowledged' });
    expect(await api.acknowledgeAlarms([acknowledged[0]!.id])).toBe(0);
  });

  it('creates, moves and deletes work orders', async () => {
    const before = await api.getWorkOrders();
    const created = await api.createWorkOrder({
      title: 'Check guard switch',
      assetId: 'P-101',
      priority: 'high',
      assigneeId: 'p1',
      dueDate: today(),
      description: '',
    });
    expect(created.status).toBe('open');
    expect(Number(created.id.slice(3))).toBeGreaterThan(Math.max(...before.map((w) => Number(w.id.slice(3)))));
    await api.updateWorkOrderStatus(created.id, 'in-progress');
    expect((await api.getWorkOrders({ status: 'in-progress' })).some((w) => w.id === created.id)).toBe(true);
    await api.deleteWorkOrder(created.id);
    expect(await api.getWorkOrders()).toHaveLength(before.length);
  });

  it('refuses a work order for an asset or person that does not exist', async () => {
    const base = { title: 'Check guard', priority: 'low' as const, dueDate: today(), description: '' };
    await expect(api.createWorkOrder({ ...base, assetId: 'NOPE', assigneeId: 'p1' })).rejects.toThrow(/Unknown asset/);
    await expect(api.createWorkOrder({ ...base, assetId: 'P-101', assigneeId: 'x9' })).rejects.toThrow(/Unknown person/);
  });

  it('lists an asset’s documents and serves each one as a PDF', async () => {
    const documents = await api.getAssetDocuments('R-202');
    expect(documents.map((d) => d.title)).toEqual(['Operating manual', 'Inspection checklist', 'Last service report']);
    const file = await api.getAssetDocumentFile('R-202', 'manual');
    expect(file.type).toBe('application/pdf');
    expect(file.size).toBe(documents[0]!.sizeBytes);
    expect(await api.getAssetDocuments('NOPE')).toEqual([]);
    await expect(api.getAssetDocumentFile('R-202', 'nope')).rejects.toThrow('Unknown document');
  });

  it('filters assets by text, line and status', async () => {
    const mills = await api.getAssets({ query: 'cnc' });
    expect(mills.every((a) => a.type === 'CNC mill')).toBe(true);
    const faults = await api.getAssets({ statuses: ['fault'], lineIds: ['L5'] });
    expect(faults.map((a) => a.id)).toEqual(['M-502']);
  });

  it('returns one overview point per bucket for each range', async () => {
    expect((await api.getOverview('24h')).production).toHaveLength(24);
    expect((await api.getOverview('7d')).production).toHaveLength(7);
    const scoped = await api.getOverview('30d', ['L1']);
    expect(scoped.production).toHaveLength(30);
    expect(Object.keys(scoped.energy[0]!.byLine)).toEqual(['L1']);
  });

  it('notifies subscribers when data changes', async () => {
    let calls = 0;
    const stop = changes.subscribe(() => calls++);
    const [first] = await api.getAlarms({ state: 'active' });
    await api.acknowledgeAlarms([first!.id]);
    stop();
    expect(calls).toBe(1);
  });
});

describe('scopeLines', () => {
  it('drops unknown and repeated line ids and falls back to every line', () => {
    expect(scopeLines(['L1', 'L1', 'L99'])).toEqual(['L1']);
    expect(scopeLines(['L99'])).toHaveLength(6);
    expect(scopeLines()).toHaveLength(6);
  });

  it('does not throw for unknown lines in the overview', async () => {
    await expect(api.getOverview('24h', ['L99'])).resolves.toBeDefined();
  });
});

describe('time buckets', () => {
  it('steps days by calendar date across a daylight-saving change', async () => {
    const { buckets } = await import('../data/series');
    // Whatever the machine's zone, consecutive daily buckets touch and labels never repeat.
    const list = buckets('30d', new Date(2026, 2, 30, 12).getTime());
    const days = list.map((b) => new Date(b.start).getDate());
    expect(new Set(list.map((b) => new Date(b.start).toDateString())).size).toBe(30);
    list.slice(1).forEach((b, i) => expect(b.start).toBe(list[i]!.end));
    expect(days[days.length - 1]).toBe(30);
  });
});

describe('validateWorkOrder', () => {
  const valid = { title: 'Replace seal', assetId: 'U-505', priority: 'low' as const, assigneeId: 'p2', dueDate: today(), description: '' };

  it('accepts a complete order', () => {
    expect(validateWorkOrder(valid)).toEqual({});
  });

  it('rejects ids that are not in the lists', () => {
    const errors = validateWorkOrder({ ...valid, assetId: 'missing' }, { assetIds: ['U-505'], personIds: ['p2'] });
    expect(errors.assetId).toMatch(/does not exist/);
  });

  it('explains each missing field', () => {
    const errors = validateWorkOrder({ ...valid, title: 'ab', assetId: '', assigneeId: '', dueDate: '2000-01-01' });
    expect(Object.keys(errors).sort()).toEqual(['assetId', 'assigneeId', 'dueDate', 'title']);
    expect(errors.dueDate).toMatch(/past/);
  });
});

describe('formatting', () => {
  it('converts temperatures with the unit after a space', () => {
    expect(formatTemperature(70, 'C')).toBe('70.0 °C');
    expect(formatTemperature(100, 'F')).toBe('212.0 °F');
  });

  it('counts calendar days until a date', () => {
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    const day = (offset: number) => {
      const d = new Date(noon.getTime() + offset * 86_400_000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    expect(daysUntil(day(0), noon.getTime())).toBe(0);
    expect(daysUntil(day(-1), noon.getTime())).toBe(-1);
    expect(daysUntil(day(3), noon.getTime())).toBe(3);
  });

  it('quotes CSV cells that need it', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'say "hi"']])).toBe('a,b\r\n"x,y","say ""hi"""');
  });
});
