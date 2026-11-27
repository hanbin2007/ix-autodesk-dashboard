/**
 * Time series for the mock plant: output, OEE, energy and asset history. Every function takes
 * `now`, so each request sees the current time window. Values are seeded per bucket, so a bucket
 * always shows the same history; the current bucket grows as time passes. Days are stepped by
 * calendar date, so daylight-saving changes never skip or repeat a day.
 */
import { assets, iso, lines } from './fixtures';
import { round, seeded } from './random';
import type { AssetHistory, DowntimeCause, EnergyData, EnergyPoint, OverviewData, ProductionPoint, TimeRange } from './types';

const HOUR = 3_600_000;

interface Bucket {
  start: number;
  /** Start of the next bucket (a day can be 23 or 25 hours long). */
  end: number;
  daily: boolean;
}

const DAYS: Record<Exclude<TimeRange, '24h'>, number> = { '7d': 7, '30d': 30 };

/** Buckets for a range, oldest first; the last one contains `now`. `periodsBack` shifts the whole window. */
export function buckets(range: TimeRange, now: number, periodsBack = 0): Bucket[] {
  if (range === '24h') {
    const last = Math.floor(now / HOUR) * HOUR - periodsBack * 24 * HOUR;
    return Array.from({ length: 24 }, (_, i) => {
      const start = last - (23 - i) * HOUR;
      return { start, end: start + HOUR, daily: false };
    });
  }
  const count = DAYS[range];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (count - 1 - i) - periodsBack * count);
    const next = new Date(day);
    next.setDate(day.getDate() + 1);
    return { start: day.getTime(), end: next.getTime(), daily: true };
  });
}

/** How much of the current bucket has passed (the same share is used for the previous period). */
function elapsedShare(bucketsNow: Bucket[], now: number): number {
  const last = bucketsNow[bucketsNow.length - 1]!;
  return Math.min(1, Math.max(0.05, (now - last.start) / (last.end - last.start)));
}

const share = (index: number, total: number, lastShare: number) => (index === total - 1 ? lastShare : 1);

/** Shift pattern: night output dips, weekends run one shift. */
function loadFactor(time: number, daily: boolean): number {
  const d = new Date(time);
  const weekend = d.getDay() === 0 || d.getDay() === 6;
  if (daily) return weekend ? 0.45 : 1;
  const h = d.getHours();
  const shift = h >= 6 && h < 22 ? 1 : 0.62;
  return (weekend ? 0.5 : 1) * shift;
}

function lineOutput(lineId: string, bucket: Bucket, part: number): { output: number; plan: number } {
  const line = lines.find((l) => l.id === lineId);
  if (!line) return { output: 0, plan: 0 };
  const r = seeded(`out-${lineId}-${bucket.start}-${bucket.daily}`);
  const hours = (bucket.end - bucket.start) / HOUR;
  const plan = line.targetPerHour * hours * loadFactor(bucket.start, bucket.daily) * part;
  // Line 5 struggles this week (the mill fault); line 2 runs a little under; others near plan.
  const efficiency = lineId === 'L5' ? r.between(0.62, 0.8) : lineId === 'L2' ? r.between(0.8, 0.95) : r.between(0.86, 1.02);
  return { output: Math.round(plan * efficiency), plan: Math.round(plan) };
}

function lineEnergyKwh(lineId: string, bucket: Bucket, part: number): number {
  const lineAssets = assets.filter((a) => a.lineId === lineId);
  const basePower = lineAssets.reduce((sum, a) => sum + Math.max(a.powerKw, 4), 0);
  const r = seeded(`energy-${lineId}-${bucket.start}-${bucket.daily}`);
  const hours = (bucket.end - bucket.start) / HOUR;
  // Base load stays on overnight; production load follows the shifts.
  const factor = 0.35 + 0.65 * loadFactor(bucket.start, bucket.daily);
  return round(basePower * hours * factor * r.between(0.92, 1.08) * part, 1);
}

function oeeFor(bucket: Bucket, lineIds: string[], output: number, plan: number): number {
  const r = seeded(`oee-${bucket.start}-${lineIds.join()}`);
  const performance = plan > 0 ? Math.min(1.05, output / plan) : 0;
  return round(Math.min(97, performance * r.between(84, 92)), 1);
}

export function productionSeries(range: TimeRange, lineIds: string[], now: number): ProductionPoint[] {
  const list = buckets(range, now);
  const lastShare = elapsedShare(list, now);
  return list.map((bucket, i) => {
    let output = 0;
    let plan = 0;
    for (const id of lineIds) {
      const v = lineOutput(id, bucket, share(i, list.length, lastShare));
      output += v.output;
      plan += v.plan;
    }
    return { at: iso(bucket.start), output, plan, oee: oeeFor(bucket, lineIds, output, plan) };
  });
}

export function energySeries(range: TimeRange, lineIds: string[], now: number): EnergyPoint[] {
  const list = buckets(range, now);
  const lastShare = elapsedShare(list, now);
  return list.map((bucket, i) => {
    const byLine: Record<string, number> = {};
    for (const id of lineIds) byLine[id] = lineEnergyKwh(id, bucket, share(i, list.length, lastShare));
    return { at: iso(bucket.start), byLine };
  });
}

/** Totals for the previous period over the same elapsed window, so the comparison is fair. */
function previousTotals(range: TimeRange, lineIds: string[], now: number) {
  const lastShare = elapsedShare(buckets(range, now), now);
  const list = buckets(range, now, 1);
  let output = 0;
  let plan = 0;
  let energyKwh = 0;
  let weightedOee = 0;
  list.forEach((bucket, i) => {
    const part = share(i, list.length, lastShare);
    let bucketOutput = 0;
    let bucketPlan = 0;
    for (const id of lineIds) {
      const v = lineOutput(id, bucket, part);
      bucketOutput += v.output;
      bucketPlan += v.plan;
      energyKwh += lineEnergyKwh(id, bucket, part);
    }
    output += bucketOutput;
    plan += bucketPlan;
    weightedOee += oeeFor(bucket, lineIds, bucketOutput, bucketPlan) * bucketPlan;
  });
  return { output, oee: round(weightedOee / Math.max(1, plan), 1), energyKwh: round(energyKwh, 0) };
}

const downtimeCauses = [
  ['changeover', 'Changeover'],
  ['breakdown', 'Breakdown'],
  ['material', 'Waiting for material'],
  ['quality', 'Quality check'],
  ['cleaning', 'Cleaning'],
  ['startup', 'Start-up losses'],
  ['other', 'Other'],
] as const;

const UNPLANNED = new Set(['breakdown', 'material', 'other']);

function downtime(range: TimeRange, lineIds: string[], lineHours: number): DowntimeCause[] {
  return downtimeCauses.map(([id, label]) => {
    const r = seeded(`downtime-${id}-${range}`);
    const perLineHour = id === 'breakdown' && lineIds.includes('L5') ? 0.075 : r.between(0.007, 0.043);
    return { id, label, minutes: Math.round(perLineHour * lineHours * 60 * 0.8) };
  });
}

export function overviewData(range: TimeRange, lineIds: string[], now: number): OverviewData {
  const list = buckets(range, now);
  const lastShare = elapsedShare(list, now);
  const lineOutputs = lineIds.map((lineId) => {
    let output = 0;
    let plan = 0;
    list.forEach((bucket, i) => {
      const v = lineOutput(lineId, bucket, share(i, list.length, lastShare));
      output += v.output;
      plan += v.plan;
    });
    return { lineId, output, plan };
  });
  const lineHours =
    list.reduce((sum, b, i) => sum + ((b.end - b.start) / HOUR) * share(i, list.length, lastShare), 0) * lineIds.length;
  const down = downtime(range, lineIds, lineHours);
  const unplanned = down.filter((d) => UNPLANNED.has(d.id)).reduce((s, d) => s + d.minutes, 0) / 60;
  const planned = down.filter((d) => !UNPLANNED.has(d.id)).reduce((s, d) => s + d.minutes, 0) / 60;
  const idle = lineHours * 0.11;
  return {
    range,
    production: productionSeries(range, lineIds, now),
    previous: previousTotals(range, lineIds, now),
    energy: energySeries(range, lineIds, now),
    downtime: down,
    allocation: {
      running: round(Math.max(0, lineHours - unplanned - planned - idle), 0),
      idle: round(idle, 0),
      plannedStop: round(planned, 0),
      unplannedStop: round(unplanned, 0),
    },
    lineOutput: lineOutputs,
  };
}

export function energyData(range: TimeRange, lineIds: string[], now: number): EnergyData {
  const series = energySeries(range, lineIds, now);
  const previous = previousTotals(range, lineIds, now);
  const lineAssets = assets.filter((a) => lineIds.includes(a.lineId));
  const basePower = lineAssets.reduce((sum, a) => sum + Math.max(a.powerKw, 4), 0);
  const loadByHour = Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: 24 }, (_, hour) => {
      const r = seeded(`load-${day}-${hour}-${lineIds.join()}`);
      const weekend = day >= 5;
      const onShift = hour >= 6 && hour < 22;
      const factor = 0.35 + 0.65 * (weekend ? (onShift && hour < 14 ? 0.55 : 0.15) : onShift ? 1 : 0.6);
      return Math.round(basePower * factor * r.between(0.9, 1.08));
    }),
  );
  const totalKwh = series.reduce((s, p) => s + Object.values(p.byLine).reduce((a, b) => a + b, 0), 0);
  const weights = lineAssets.map((a) => ({ assetId: a.id, weight: Math.max(a.powerKw, 4) }));
  const weightSum = weights.reduce((s, a) => s + a.weight, 0) || 1;
  return {
    range,
    series,
    previousKwh: previous.energyKwh,
    peakKw: Math.max(...loadByHour.flat()),
    loadByHour,
    topAssets: weights
      .map((a) => ({ assetId: a.assetId, kwh: round((a.weight / weightSum) * totalKwh, 0) }))
      .sort((a, b) => b.kwh - a.kwh),
    pricePerKwh: 0.14,
    co2KgPerKwh: 0.38,
  };
}

export function assetHistory(assetId: string, now: number): AssetHistory {
  const asset = assets.find((a) => a.id === assetId);
  if (!asset) return { assetId, temperature: [], power: [] };
  const list = buckets('24h', now);
  const last = list.length - 1;
  // A faulty asset has been heating up all day; the others hold steady around their reading.
  const start = asset.status === 'fault' ? asset.temperatureLimitC * 0.8 : asset.temperatureC;
  const temperature = list.map((bucket, i) => {
    const r = seeded(`temp-${assetId}-${bucket.start}`);
    const value = i === last ? asset.temperatureC : start + (asset.temperatureC - start) * (i / last) + r.between(-1.5, 1.5);
    return { at: iso(bucket.start), value: round(value, 1) };
  });
  const power = list.map((bucket) => {
    const r = seeded(`power-${assetId}-${bucket.start}`);
    return { at: iso(bucket.start), value: round(asset.powerKw * loadFactor(bucket.start, false) * r.between(0.9, 1.1), 1) };
  });
  return { assetId, temperature, power };
}
