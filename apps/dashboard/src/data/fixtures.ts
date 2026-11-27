/**
 * The mock plant: lines, assets, people, alarms and work orders. Times are relative to when the
 * app loaded, so the data always looks current. Seeded, so it is the same on every load.
 */
import { round, seeded } from './random';
import type { Alarm, AlarmSeverity, Asset, AssetStatus, AssetType, Person, ProductionLine, WorkOrder } from './types';

export const NOW = (() => {
  const d = new Date();
  d.setSeconds(0, 0);
  return d.getTime();
})();

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const iso = (time: number) => new Date(time).toISOString();
export const isoDate = (time: number) => {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const SITE = { name: 'Riverside plant', timezone: 'Local time' };

export const lines: ProductionLine[] = [
  { id: 'L1', name: 'Line 1', process: 'Stamping', targetPerHour: 220 },
  { id: 'L2', name: 'Line 2', process: 'Welding', targetPerHour: 180 },
  { id: 'L3', name: 'Line 3', process: 'Assembly', targetPerHour: 160 },
  { id: 'L4', name: 'Line 4', process: 'Painting', targetPerHour: 140 },
  { id: 'L5', name: 'Line 5', process: 'Machining', targetPerHour: 90 },
  { id: 'L6', name: 'Line 6', process: 'Packaging', targetPerHour: 240 },
];

export const people: Person[] = [
  { id: 'p1', name: 'Maya Chen', role: 'Maintenance lead' },
  { id: 'p2', name: 'Daniel Okafor', role: 'Electrical technician' },
  { id: 'p3', name: 'Sofia Ramirez', role: 'Mechanical technician' },
  { id: 'p4', name: 'Liam Novak', role: 'Automation engineer' },
  { id: 'p5', name: 'Priya Natarajan', role: 'Reliability engineer' },
  { id: 'p6', name: 'Tom Becker', role: 'Shift supervisor' },
];

/** The signed-in user of the demo. */
export const currentUser: Person = { id: 'p6', name: 'Tom Becker', role: 'Shift supervisor' };

const typeProfile: Record<AssetType, { temp: number; limit: number; power: number; vendor: string[] }> = {
  Press: { temp: 48, limit: 65, power: 75, vendor: ['Kessler Pressen', 'Atlas Forming'] },
  Robot: { temp: 41, limit: 60, power: 12, vendor: ['Nordarm Robotics', 'Kinetix'] },
  Conveyor: { temp: 34, limit: 50, power: 6, vendor: ['FlowLine', 'Rollmatic'] },
  'CNC mill': { temp: 54, limit: 70, power: 28, vendor: ['Vertex Machining', 'Hollis CNC'] },
  Oven: { temp: 182, limit: 220, power: 140, vendor: ['ThermoCure'] },
  Compressor: { temp: 68, limit: 85, power: 55, vendor: ['AirCore', 'Brennan Air'] },
  Pump: { temp: 44, limit: 60, power: 15, vendor: ['Hydra Pumps'] },
  Packer: { temp: 37, limit: 55, power: 18, vendor: ['Boxwell', 'PackRight'] },
};

const assetPlan: Array<[string, string, AssetType, string]> = [
  ['P-101', 'Press P-101', 'Press', 'L1'],
  ['P-102', 'Press P-102', 'Press', 'L1'],
  ['R-103', 'Transfer robot R-103', 'Robot', 'L1'],
  ['C-104', 'Conveyor C-104', 'Conveyor', 'L1'],
  ['K-105', 'Compressor K-105', 'Compressor', 'L1'],
  ['R-201', 'Welding robot R-201', 'Robot', 'L2'],
  ['R-202', 'Welding robot R-202', 'Robot', 'L2'],
  ['R-203', 'Welding robot R-203', 'Robot', 'L2'],
  ['C-204', 'Conveyor C-204', 'Conveyor', 'L2'],
  ['R-301', 'Assembly robot R-301', 'Robot', 'L3'],
  ['P-302', 'Press-fit station P-302', 'Press', 'L3'],
  ['C-303', 'Conveyor C-303', 'Conveyor', 'L3'],
  ['R-304', 'Screwing robot R-304', 'Robot', 'L3'],
  ['O-401', 'Curing oven O-401', 'Oven', 'L4'],
  ['R-402', 'Paint robot R-402', 'Robot', 'L4'],
  ['U-403', 'Paint pump U-403', 'Pump', 'L4'],
  ['C-404', 'Conveyor C-404', 'Conveyor', 'L4'],
  ['K-405', 'Compressor K-405', 'Compressor', 'L4'],
  ['M-501', 'CNC mill M-501', 'CNC mill', 'L5'],
  ['M-502', 'CNC mill M-502', 'CNC mill', 'L5'],
  ['M-503', 'CNC mill M-503', 'CNC mill', 'L5'],
  ['M-504', 'CNC mill M-504', 'CNC mill', 'L5'],
  ['U-505', 'Coolant pump U-505', 'Pump', 'L5'],
  ['X-601', 'Case packer X-601', 'Packer', 'L6'],
  ['X-602', 'Case packer X-602', 'Packer', 'L6'],
  ['C-603', 'Conveyor C-603', 'Conveyor', 'L6'],
  ['R-604', 'Palletizing robot R-604', 'Robot', 'L6'],
  ['K-605', 'Compressor K-605', 'Compressor', 'L6'],
];

const fixedStatus: Record<string, AssetStatus> = {
  'R-202': 'fault',
  'M-502': 'fault',
  'P-102': 'maintenance',
  'U-505': 'maintenance',
  'C-603': 'idle',
  'R-304': 'idle',
  'K-405': 'offline',
};

export const assets: Asset[] = assetPlan.map(([id, name, type, lineId]) => {
  const r = seeded(`asset-${id}`);
  const profile = typeProfile[type];
  const status = fixedStatus[id] ?? 'running';
  const running = status === 'running';
  const hot = id === 'M-502' || id === 'O-401';
  const temperatureC = round(
    status === 'offline' ? 22 : profile.temp * r.between(0.9, 1.08) + (hot ? profile.limit - profile.temp + r.between(1, 4) : 0),
  );
  return {
    id,
    name,
    type,
    lineId,
    status,
    utilization: round(running ? r.between(72, 96) : status === 'idle' ? r.between(20, 45) : r.between(0, 15)),
    health: Math.round(status === 'fault' ? r.between(28, 45) : status === 'maintenance' ? r.between(50, 65) : r.between(68, 98)),
    temperatureC,
    temperatureLimitC: profile.limit,
    powerKw: round(running ? profile.power * r.between(0.8, 1.1) : status === 'idle' ? profile.power * 0.25 : status === 'offline' ? 0 : profile.power * 0.05),
    runtimeHours: Math.round(r.between(4_000, 42_000)),
    lastServiceAt: iso(NOW - r.int(10, 120) * DAY),
    nextServiceAt: iso(NOW + r.int(-3, 40) * DAY + r.int(0, 23) * HOUR),
    vendor: r.pick(profile.vendor),
    firmware: `V${r.int(2, 4)}.${r.int(0, 9)}.${r.int(0, 12)}`,
    installedAt: isoDate(NOW - r.int(2 * 365, 11 * 365) * DAY),
  };
});

const messagesByType: Record<AssetType, Array<[AlarmSeverity, string]>> = {
  Press: [
    ['danger', 'Hydraulic pressure low'],
    ['warning', 'Die temperature above limit'],
    ['caution', 'Lubrication level low'],
    ['information', 'Tool change completed'],
  ],
  Robot: [
    ['danger', 'Collision detected'],
    ['warning', 'Joint 4 motor current high'],
    ['caution', 'Cycle time over target'],
    ['information', 'Program updated'],
  ],
  Conveyor: [
    ['warning', 'Belt slip detected'],
    ['caution', 'Jam sensor triggered'],
    ['information', 'Speed set to 0.8 m/s'],
  ],
  'CNC mill': [
    ['critical', 'Spindle temperature above 70 °C'],
    ['danger', 'Spindle vibration above limit'],
    ['warning', 'Tool wear above 90 %'],
    ['caution', 'Coolant flow low'],
  ],
  Oven: [
    ['warning', 'Zone 3 temperature above 215 °C'],
    ['caution', 'Exhaust fan speed low'],
    ['information', 'Recipe changed to Clearcoat B'],
  ],
  Compressor: [
    ['danger', 'Communication lost'],
    ['warning', 'Outlet pressure low'],
    ['caution', 'Filter differential pressure high'],
  ],
  Pump: [
    ['warning', 'Flow below 20 l/min'],
    ['caution', 'Seal leakage suspected'],
    ['information', 'Service due in 2 days'],
  ],
  Packer: [
    ['warning', 'Carton feed empty'],
    ['caution', 'Glue temperature low'],
    ['information', 'Batch 4418 completed'],
  ],
};

function makeAlarms(): Alarm[] {
  const r = seeded('alarms-v1');
  const list: Alarm[] = [];
  // A few fixed alarms tell a consistent story with the asset states.
  const fixed: Array<[string, AlarmSeverity, string, number, boolean]> = [
    ['M-502', 'critical', 'Spindle temperature above 70 °C', 12, true],
    ['R-202', 'danger', 'Collision detected', 38, true],
    ['O-401', 'warning', 'Zone 3 temperature above 215 °C', 55, true],
    ['K-405', 'danger', 'Communication lost', 140, true],
    ['X-601', 'caution', 'Glue temperature low', 22, true],
  ];
  fixed.forEach(([assetId, severity, message, minutesAgo, active], i) => {
    const asset = assets.find((a) => a.id === assetId)!;
    list.push({
      id: `A-${9100 + i}`,
      assetId,
      lineId: asset.lineId,
      severity,
      message,
      raisedAt: iso(NOW - minutesAgo * 60_000),
      state: active ? 'active' : 'acknowledged',
    });
  });
  for (let i = 0; i < 44; i++) {
    const asset = r.pick(assets);
    const [severity, message] = r.pick(messagesByType[asset.type]);
    // About a third of the alarms cluster in the last day.
    const minutesAgo = Math.round(r.between(20, 7 * 24 * 60) * (r.chance(0.3) ? 0.15 : 1));
    const active = minutesAgo < 6 * 60 && severity !== 'information' && r.chance(0.55);
    const raisedAt = NOW - minutesAgo * 60_000;
    list.push({
      id: `A-${9000 - i}`,
      assetId: asset.id,
      lineId: asset.lineId,
      severity,
      message,
      raisedAt: iso(raisedAt),
      state: active ? 'active' : 'acknowledged',
      ...(active
        ? {}
        : {
            acknowledgedBy: r.pick(people).name,
            acknowledgedAt: iso(raisedAt + r.int(2, 90) * 60_000),
          }),
    });
  }
  return list.sort((a, b) => +new Date(b.raisedAt) - +new Date(a.raisedAt));
}

export const alarms: Alarm[] = makeAlarms();

const workOrderTitles: Array<[string, string]> = [
  ['Replace spindle bearing', 'Spindle runs hot under load. Replace the front bearing and check alignment.'],
  ['Recalibrate joint 4', 'Motor current high on joint 4 after the collision. Recalibrate and check the gearbox.'],
  ['Clean exhaust fan', 'Exhaust fan speed low in zone 3. Clean the fan and the duct filter.'],
  ['Restore network link', 'Compressor lost its connection to the controller. Check the switch port and cable.'],
  ['Change hydraulic filter', 'Hydraulic pressure drops during long runs. Change the return filter.'],
  ['Tension conveyor belt', 'Belt slip on the incline section. Adjust tension and check the drive roller.'],
  ['Replace coolant pump seal', 'Coolant leaking at the pump seal. Replace the seal kit.'],
  ['Quarterly safety check', 'Check light curtains, emergency stops and guard switches.'],
  ['Lubricate guide rails', 'Monthly lubrication of the press guide rails.'],
  ['Update robot program', 'Load the new weld path for model variant C.'],
  ['Inspect glue unit', 'Glue temperature drops below set point. Inspect the heater and sensor.'],
  ['Replace die cushion seal', 'Oil on the die cushion. Replace the seal and top up oil.'],
  ['Thermal camera survey', 'Check electrical cabinets on lines 1 and 2 for hot spots.'],
  ['Calibrate oven sensors', 'Annual calibration of the zone temperature sensors.'],
  ['Vibration baseline', 'Record new vibration baselines after the spindle repair.'],
  ['Replace air dryer cartridge', 'Dew point rising. Replace the desiccant cartridge.'],
];

const workOrderAssets = ['M-502', 'R-202', 'O-401', 'K-405', 'P-101', 'C-204', 'U-505', 'R-604', 'P-102', 'R-201', 'X-601', 'P-302', 'K-105', 'O-401', 'M-501', 'K-605'];

function makeWorkOrders(): WorkOrder[] {
  const r = seeded('work-orders-v1');
  return workOrderTitles.map(([title, description], i) => {
    const status = i < 7 ? 'open' : i < 11 ? 'in-progress' : 'done';
    const dueOffset = status === 'done' ? -r.int(1, 12) : r.int(-3, 14);
    return {
      id: `WO-${1042 + i}`,
      title,
      description,
      assetId: workOrderAssets[i]!,
      priority: i < 3 ? 'high' : r.pick(['low', 'medium', 'medium', 'high'] as const),
      status,
      assigneeId: r.pick(people.slice(0, 5)).id,
      dueDate: isoDate(NOW + dueOffset * DAY),
      createdAt: iso(NOW - r.int(1, 20) * DAY),
    };
  });
}

export const workOrders: WorkOrder[] = makeWorkOrders();
