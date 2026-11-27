/**
 * Mock asset documents: an operating manual, an inspection checklist and the last service
 * report, written as real PDFs from the asset's own data so download and preview work.
 */
import { SITE, lines, people } from './fixtures';
import { makePdf } from './pdf';
import type { PdfContent } from './pdf';
import { seeded } from './random';
import type { Asset, AssetDocument, AssetType } from './types';

const checks: Record<AssetType, string[]> = {
  Press: ['Hydraulic oil level and leaks', 'Die clamps and bolster bolts', 'Two-hand control and light curtain', 'Ram guide lubrication'],
  Robot: ['Axis brakes and cable dress pack', 'Gripper or tool changer function', 'Safety fence and door switches', 'Gearbox oil level, axes 1 to 3'],
  Conveyor: ['Belt tension and tracking', 'Roller bearings for noise', 'Emergency pull cords', 'Drive chain lubrication'],
  'CNC mill': ['Spindle runout and noise', 'Coolant concentration and level', 'Way covers and wipers', 'Tool changer alignment'],
  Oven: ['Burner flame pattern', 'Door seals and insulation', 'Exhaust fan and airflow switch', 'Over-temperature cut-out test'],
  Compressor: ['Oil level and condensate drain', 'Air filter differential pressure', 'Safety valve test', 'Belt and coupling condition'],
  Pump: ['Mechanical seal for leaks', 'Bearing temperature and noise', 'Suction strainer', 'Coupling alignment'],
  Packer: ['Glue system nozzles', 'Carton magazine guides', 'Safety interlocks', 'Vacuum cups and hoses'],
};

const dateText = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

interface DocumentSpec {
  id: string;
  title: string;
  slug: string;
  updatedAt: string;
  content: PdfContent;
}

function specs(asset: Asset): DocumentSpec[] {
  const line = lines.find((l) => l.id === asset.lineId);
  const r = seeded(`docs-${asset.id}`);
  const technician = r.pick(people.filter((p) => /technician|engineer/i.test(p.role)));
  const header = `${asset.name} · ${asset.id} · ${line?.name ?? asset.lineId} · ${SITE.name}`;
  const serviceDate = dateText(asset.lastServiceAt);

  return [
    {
      id: 'manual',
      title: 'Operating manual',
      slug: 'operating-manual',
      updatedAt: `${asset.installedAt}T08:00:00.000Z`,
      content: {
        title: `${asset.type} operating manual`,
        subtitle: header,
        lines: [
          { text: 'Asset', bold: true },
          `Vendor: ${asset.vendor}`,
          `Firmware: ${asset.firmware}`,
          `In service since: ${dateText(asset.installedAt)}`,
          '',
          { text: 'Operating limits', bold: true },
          `Temperature alarm limit: ${asset.temperatureLimitC} °C`,
          'Stop the asset and call maintenance when the limit alarm stays active for more than 5 minutes.',
          '',
          { text: 'Safety', bold: true },
          'Lock out and tag out the asset before opening any guard or panel.',
          'Only trained staff may change parameters or bypass interlocks.',
        ],
      },
    },
    {
      id: 'checklist',
      title: 'Inspection checklist',
      slug: 'inspection-checklist',
      updatedAt: asset.lastServiceAt,
      content: {
        title: 'Inspection checklist',
        subtitle: header,
        lines: [
          `Interval: every 30 days. Last done ${serviceDate}.`,
          '',
          ...checks[asset.type].map((item) => `[  ]  ${item}`),
          '[  ]  Clean the asset and its surroundings',
          '',
          'Signed: ____________________    Date: ____________',
        ],
      },
    },
    {
      id: 'service-report',
      title: 'Last service report',
      slug: 'service-report',
      updatedAt: asset.lastServiceAt,
      content: {
        title: 'Service report',
        subtitle: header,
        lines: [
          `Date: ${serviceDate}`,
          `Technician: ${technician.name}, ${technician.role.toLowerCase()}`,
          `Runtime at service: ${Math.max(0, asset.runtimeHours - r.int(200, 1500)).toLocaleString('en-GB')} h`,
          '',
          { text: 'Work done', bold: true },
          ...checks[asset.type].slice(0, 3).map((item) => `•  ${item}: checked, within limits`),
          `•  Firmware checked: ${asset.firmware}`,
          '',
          { text: 'Next service', bold: true },
          dateText(asset.nextServiceAt),
        ],
      },
    },
  ];
}

/** The documents of an asset, each with its file. */
export function assetDocuments(asset: Asset): Array<{ document: AssetDocument; bytes: Uint8Array<ArrayBuffer> }> {
  return specs(asset).map((spec) => {
    const bytes = makePdf(spec.content);
    return {
      bytes,
      document: {
        id: spec.id,
        assetId: asset.id,
        title: spec.title,
        fileName: `${asset.id}-${spec.slug}.pdf`,
        format: 'PDF',
        sizeBytes: bytes.length,
        updatedAt: spec.updatedAt,
      },
    };
  });
}
