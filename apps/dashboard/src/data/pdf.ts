/**
 * Writes a small one-page PDF (title, subtitle and lines of text) without a library, so the mock
 * backend can serve real files for asset documents. Text uses the built-in Helvetica fonts with
 * WinAnsi encoding, so Latin-1 characters such as ° and · print; anything else becomes "?".
 */

export interface PdfLine {
  text: string;
  bold?: boolean;
}

export interface PdfContent {
  title: string;
  subtitle?: string;
  /** Body lines; an empty string leaves a blank line. Long lines wrap. */
  lines: Array<string | PdfLine>;
}

/** WinAnsi codes for the few characters outside Latin-1 that our texts use. */
const WIN_ANSI: Record<string, number> = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };

/** A PDF string literal body: one byte per character, with \, ( and ) escaped. */
function pdfText(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0x3f;
    const byte = (code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff) ? code : (WIN_ANSI[ch] ?? 0x3f);
    const char = String.fromCharCode(byte);
    out += char === '(' || char === ')' || char === '\\' ? `\\${char}` : char;
  }
  return out;
}

/**
 * A PDF text string (document metadata such as /Title): UTF-16BE with a byte-order mark, as hex,
 * so any character survives. Font text on the page uses pdfText instead.
 */
function pdfTextString(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

/** Breaks text into lines of at most `width` characters, splitting words longer than a line. */
function wrap(text: string, width = 92): string[] {
  if (text.length <= width) return [text];
  const out: string[] = [];
  let line = '';
  const words = text.split(' ').flatMap((word) => word.match(new RegExp(`.{1,${width}}`, 'g')) ?? ['']);
  for (const word of words) {
    if (line && line.length + 1 + word.length > width) {
      out.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) out.push(line);
  return out;
}

/** A4 page, 56pt margins; body text 10.5pt on a 15pt line. */
export function makePdf({ title, subtitle, lines }: PdfContent): Uint8Array<ArrayBuffer> {
  const body = lines.flatMap((line) => {
    const { text, bold = false } = typeof line === 'string' ? { text: line } : line;
    return text ? wrap(text).map((part) => ({ text: part, bold })) : [{ text: '', bold }];
  });

  const stream = [
    'BT /F2 18 Tf 56 770 Td',
    `(${pdfText(title)}) Tj ET`,
    subtitle ? `BT /F1 10 Tf 56 750 Td (${pdfText(subtitle)}) Tj ET` : '',
    '0.6 G 56 738 m 539 738 l S',
    'BT 15 TL 56 712 Td',
    ...body.map(({ text, bold }) => (text ? `/${bold ? 'F2' : 'F1'} 10.5 Tf (${pdfText(text)}) Tj T*` : 'T*')),
    'ET',
  ]
    .filter(Boolean)
    .join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    `<< /Title ${pdfTextString(title)} /Producer (Plant operations demo) >>`,
  ];

  // Every character is one byte (≤ 0xFF), so string offsets are byte offsets.
  let out = '%PDF-1.4\n%âãÏÓ\n';
  const offsets = objects.map((object, index) => {
    const offset = out.length;
    out += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
  return bytes;
}
