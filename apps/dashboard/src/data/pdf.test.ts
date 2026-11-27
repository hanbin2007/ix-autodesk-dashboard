import { describe, expect, it } from 'vitest';
import { assetDocuments } from './documents';
import { assets } from './fixtures';
import { makePdf } from './pdf';

const text = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join('');

describe('makePdf', () => {
  const pdf = text(makePdf({ title: 'Report (draft)', subtitle: 'Line 2 · Welding', lines: ['Limit: 60 °C', { text: 'Bold', bold: true }, '', 'A\\B'] }));

  it('writes a PDF with a valid cross-reference table', () => {
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    const xrefAt = Number(/startxref\n(\d+)\n/.exec(pdf)?.[1]);
    expect(pdf.slice(xrefAt, xrefAt + 4)).toBe('xref');
    const offsets = [...pdf.slice(xrefAt).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(7);
    offsets.forEach((offset, index) => expect(pdf.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true));
  });

  it('declares the content stream length in bytes', () => {
    const match = /<< \/Length (\d+) >>\nstream\n/.exec(pdf)!;
    const start = match.index + match[0].length;
    expect(pdf.slice(start + Number(match[1]), start + Number(match[1]) + 10)).toBe('\nendstream');
  });

  it('writes the title metadata as UTF-16 and breaks words longer than a line', () => {
    const titled = text(makePdf({ title: 'Ölwechsel – Linie 2', lines: ['x'.repeat(150)] }));
    expect(titled).toContain('/Title <FEFF00D6006C');
    expect(titled).toContain('2013'); // the en dash, as a UTF-16 code unit
    const longLines = [...titled.matchAll(/\((x+)\) Tj/g)].map((m) => m[1]!.length);
    expect(longLines).toEqual([92, 58]);
  });

  it('escapes PDF string syntax and encodes Latin-1 as single bytes', () => {
    expect(pdf).toContain('(Report \\(draft\\)) Tj');
    expect(pdf).toContain('(A\\\\B) Tj');
    expect(pdf).toContain('Limit: 60 °C');
    expect(pdf).toContain('Line 2 · Welding');
  });
});

describe('assetDocuments', () => {
  it('gives every asset a manual, a checklist and its last service report, sized by the real file', () => {
    for (const asset of assets) {
      const docs = assetDocuments(asset);
      expect(docs.map((d) => d.document.id)).toEqual(['manual', 'checklist', 'service-report']);
      for (const { document, bytes } of docs) {
        expect(document.sizeBytes).toBe(bytes.length);
        expect(document.fileName).toMatch(new RegExp(`^${asset.id}-.+\\.pdf$`));
      }
    }
  });
});
