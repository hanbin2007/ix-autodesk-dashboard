import type { Status } from '@ixa/ui';

/** Fixed sample content for the component gallery. Deterministic so screenshots stay stable. */

export interface DemoAsset {
  id: string;
  name: string;
  line: string;
  status: Status;
  statusLabel: string;
  temperature: number;
  power: number;
  utilization: number;
}

export const demoAssets: DemoAsset[] = [
  { id: 'M-201', name: 'Press 1', line: 'Line 1', status: 'success', statusLabel: 'Running', temperature: 61.2, power: 42.6, utilization: 87 },
  { id: 'M-202', name: 'Press 2', line: 'Line 1', status: 'success', statusLabel: 'Running', temperature: 58.9, power: 39.8, utilization: 82 },
  { id: 'M-203', name: 'Transfer robot', line: 'Line 1', status: 'caution', statusLabel: 'Slow cycle', temperature: 44.1, power: 12.3, utilization: 64 },
  { id: 'M-204', name: 'Spindle motor', line: 'Line 3', status: 'warning', statusLabel: 'Overheating', temperature: 73.5, power: 18.7, utilization: 91 },
  { id: 'M-205', name: 'Weld cell A', line: 'Line 2', status: 'success', statusLabel: 'Running', temperature: 55.0, power: 64.2, utilization: 78 },
  { id: 'M-206', name: 'Weld cell B', line: 'Line 2', status: 'danger', statusLabel: 'Fault', temperature: 38.4, power: 0, utilization: 0 },
  { id: 'M-207', name: 'Paint booth', line: 'Line 4', status: 'neutral', statusLabel: 'Idle', temperature: 27.9, power: 3.1, utilization: 12 },
  { id: 'M-208', name: 'Conveyor C2', line: 'Line 3', status: 'success', statusLabel: 'Running', temperature: 35.6, power: 7.4, utilization: 95 },
  { id: 'M-209', name: 'CNC mill 4', line: 'Line 6', status: 'information', statusLabel: 'Changeover', temperature: 41.0, power: 9.8, utilization: 40 },
  { id: 'M-210', name: 'Palletizer', line: 'Line 5', status: 'success', statusLabel: 'Running', temperature: 33.3, power: 11.6, utilization: 73 },
  { id: 'M-211', name: 'Air compressor', line: 'Utilities', status: 'critical', statusLabel: 'Pressure loss', temperature: 82.7, power: 55.0, utilization: 99 },
  { id: 'M-212', name: 'Label printer', line: 'Line 5', status: 'success', statusLabel: 'Running', temperature: 30.2, power: 1.2, utilization: 68 },
];

export const hours = ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
export const outputLine1 = [118, 124, 131, 129, 136, 140, 112, 127, 138, 142, 139, 133];
export const outputLine3 = [96, 101, 99, 108, 112, 104, 88, 97, 109, 115, 117, 111];
export const outputPlan = [120, 120, 125, 125, 130, 130, 110, 125, 130, 135, 135, 130];

export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const energyByShift = {
  early: [412, 398, 425, 431, 407, 262, 140],
  late: [386, 391, 402, 396, 379, 215, 118],
  night: [244, 236, 251, 248, 230, 162, 96],
};
export const energyByArea = {
  assembly: [520, 505, 531, 540, 512, 301, 160],
  paint: [302, 296, 318, 309, 290, 188, 104],
  machining: [220, 224, 229, 226, 214, 150, 90],
};

export const downtimeCauses = [
  { id: 'tooling', label: 'Tool change', value: 214 },
  { id: 'material', label: 'Material shortage', value: 168 },
  { id: 'fault', label: 'Electrical fault', value: 131 },
  { id: 'quality', label: 'Quality hold', value: 86 },
  { id: 'cleaning', label: 'Cleaning', value: 64 },
  { id: 'other', label: 'Operator break', value: 41 },
];

export const timeAllocation = [
  { id: 'running', label: 'Running', value: 412 },
  { id: 'idle', label: 'Idle', value: 96 },
  { id: 'planned', label: 'Planned stop', value: 58 },
  { id: 'unplanned', label: 'Unplanned stop', value: 37 },
  { id: 'changeover', label: 'Changeover', value: 29 },
];

export const heatHours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
export const heatValues = weekdays.map((_, d) =>
  heatHours.map((__, h) => {
    const working = h >= 6 && h < 22 ? 1 : 0.45;
    const weekend = d >= 5 ? 0.6 : 1;
    const wave = 1 + 0.12 * Math.sin((h + d) * 0.9);
    return Math.round(820 * working * weekend * wave);
  }),
);

export const oeeTrend = [74.2, 75.1, 74.8, 76.0, 76.9, 76.4, 77.8, 78.1, 77.5, 78.9, 79.4, 79.1];
export const energyTrend = [1210, 1184, 1225, 1198, 1176, 1162, 1170, 1149, 1138, 1144, 1121, 1106];
