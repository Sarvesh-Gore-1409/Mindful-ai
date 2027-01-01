export type Report = { period: string; name?: string; summary: string; rows: [string, string][] };

function reportCanvas(report: Report) {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 330 + report.rows.length * 54;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Report rendering is unavailable in this browser.');
  ctx.fillStyle = '#fff9f0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fce1d5';
  ctx.fillRect(50, 46, 900, 180);
  ctx.fillStyle = '#783521';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('MindfulStep AI', 80, 90);
  ctx.font = 'bold 49px Georgia';
  ctx.fillText('My growth report', 80, 153);
  ctx.fillStyle = '#69483d';
  ctx.font = '25px sans-serif';
  const byline = [report.period, report.name].filter(Boolean).join('  ·  ');
  ctx.fillText(byline, 80, 195, 820);
  ctx.fillText(report.summary, 60, 275, 880);
  report.rows.forEach(([label, value], index) => {
    const y = 320 + index * 54;
    ctx.fillStyle = index % 2 === 0 ? '#f4eadc' : '#fffdfa';
    ctx.fillRect(60, y - 31, 880, 48);
    ctx.fillStyle = '#30251f';
    ctx.font = '22px sans-serif';
    ctx.fillText(label, 80, y, 540);
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(value, 920, y, 280);
    ctx.textAlign = 'left';
  });
  return canvas;
}

// The same rendered card is used for PNG, print and a one-page PDF.
function asPdf(canvas: HTMLCanvasElement) {
  const jpeg = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.94).split(',')[1]!), (char) =>
    char.charCodeAt(0),
  );
  const out: BlobPart[] = [];
  const offsets = [0];
  let length = 0;
  function append(value: string | Uint8Array<ArrayBuffer>) {
    const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
    length += bytes.byteLength;
    out.push(bytes);
  }
  function object(id: number, payload: string) {
    offsets[id] = length;
    append(id + ' 0 obj\n' + payload + '\nendobj\n');
  }
  append('%PDF-1.4\n');
  const width = 595,
    height = Math.round((width * canvas.height) / canvas.width);
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
      width +
      ' ' +
      height +
      '] /Resources << /XObject << /Card 4 0 R >> >> /Contents 5 0 R >>',
  );
  offsets[4] = length;
  append(
    '4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' +
      canvas.width +
      ' /Height ' +
      canvas.height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      jpeg.length +
      ' >>\nstream\n',
  );
  append(jpeg);
  append('\nendstream\nendobj\n');
  const instructions = 'q\n' + width + ' 0 0 ' + height + ' 0 0 cm\n/Card Do\nQ\n';
  object(5, '<< /Length ' + instructions.length + ' >>\nstream\n' + instructions + 'endstream');
  const table = length;
  append(
    'xref\n0 6\n0000000000 65535 f \n' +
      offsets
        .slice(1)
        .map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n')
        .join('') +
      'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
      table +
      '\n%%EOF\n',
  );
  return new Blob(out, { type: 'application/pdf' });
}

export async function downloadReport(report: Report, format: 'png' | 'pdf') {
  const canvas = reportCanvas(report);
  const blob =
    format === 'pdf'
      ? asPdf(canvas)
      : await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((image) =>
            image ? resolve(image) : reject(Error('Could not create the PNG.')),
          ),
        );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mindfulstep-growth-report.' + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
