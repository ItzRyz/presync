'use client';

import JSZip from 'jszip';

export type ExportContentMode = 'card' | 'qr' | 'barcode';
export type ExportFileFormat = 'png' | 'svg';

export type ExportableMember = {
    id: string;
    fullName: string;
    barcodeId: string;
    divisionName: string | null;
    batch: string;
};

function sanitizeSegment(value: string): string {
    return value
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function escapeXml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/**
 * Format nama file sesuai ketentuan: `ID Barcode_Nama_Divisi_Batch`.
 */
export function formatMemberExportFilename(
    member: Pick<ExportableMember, 'barcodeId' | 'fullName' | 'divisionName' | 'batch'>,
    content: ExportContentMode,
    ext: ExportFileFormat
): string {
    const idSeg = sanitizeSegment(member.barcodeId || 'NOID');
    const nameSeg = sanitizeSegment(member.fullName || 'Anggota');
    const divSeg = sanitizeSegment(member.divisionName || 'Tanpa_Divisi');
    const batchSeg = sanitizeSegment(member.batch || '01');
    const suffix = content === 'card' ? '' : `-${content}`;
    return `${idSeg}_${nameSeg}_${divSeg}_${batchSeg}${suffix}.${ext}`;
}

export function serializeSvgElement(svgEl: SVGSVGElement): string {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    if (!clone.getAttribute('xmlns')) {
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
    return new XMLSerializer().serializeToString(clone);
}

function getSvgViewBoxOrSize(svgEl: SVGSVGElement): { width: number; height: number; inner: string } {
    const vb = svgEl.getAttribute('viewBox');
    let width = Number(svgEl.getAttribute('width')) || 0;
    let height = Number(svgEl.getAttribute('height')) || 0;

    if (vb) {
        const parts = vb.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            if (!width) width = parts[2];
            if (!height) height = parts[3];
        }
    }

    if (!width || !height) {
        const rect = svgEl.getBoundingClientRect();
        width = width || Math.round(rect.width) || 200;
        height = height || Math.round(rect.height) || 80;
    }

    return {
        width,
        height,
        inner: svgEl.innerHTML,
    };
}

/**
 * Menyusun SVG Kartu Anggota Gabungan (Nama Lengkap, Divisi, Batch, ID ISC, QR Code, Barcode 128)
 * dengan latar putih bersih agar siap simpan di galeri maupun cetak.
 */
export function buildCombinedCardSvg(
    qrSvgEl: SVGSVGElement,
    barcodeSvgEl: SVGSVGElement,
    member: Pick<ExportableMember, 'barcodeId' | 'fullName' | 'divisionName' | 'batch'>
): string {
    const cardW = 480;
    const cardH = 540;
    const qrMeta = getSvgViewBoxOrSize(qrSvgEl);
    const bcMeta = getSvgViewBoxOrSize(barcodeSvgEl);

    const qrTargetSize = 210;
    const qrX = (cardW - qrTargetSize) / 2;
    const qrY = 148;

    const bcTargetW = 360;
    const bcTargetH = 104;
    const bcX = (cardW - bcTargetW) / 2;
    const bcY = 392;

    const fullName = escapeXml(member.fullName);
    const division = escapeXml(member.divisionName ?? 'Tanpa Divisi');
    const batch = escapeXml(`Batch ${member.batch}`);
    const barcodeId = escapeXml(member.barcodeId);

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${cardW}" height="${cardH}" viewBox="0 0 ${cardW} ${cardH}">
  <rect width="${cardW}" height="${cardH}" rx="20" fill="#ffffff" stroke="#e2e8f0" stroke-width="2" />
  <rect x="0" y="0" width="${cardW}" height="118" rx="20" fill="#f8fafc" />
  <rect x="0" y="98" width="${cardW}" height="20" fill="#f8fafc" />
  <line x1="0" y1="118" x2="${cardW}" y2="118" stroke="#e2e8f0" stroke-width="1.5" />

  <text x="28" y="38" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" fill="#64748b" letter-spacing="1.2">INFORMATICS STUDY CLUB · KARTU ANGGOTA</text>
  <text x="28" y="68" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" fill="#0f172a">${fullName}</text>
  <text x="28" y="96" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#334155">${division} · ${batch}</text>

  <rect x="318" y="74" width="134" height="30" rx="8" fill="#eef2ff" stroke="#c7d2fe" stroke-width="1" />
  <text x="385" y="94" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#1e3a8a">${barcodeId}</text>

  <svg x="${qrX}" y="${qrY}" width="${qrTargetSize}" height="${qrTargetSize}" viewBox="0 0 ${qrMeta.width} ${qrMeta.height}">
    ${qrMeta.inner}
  </svg>

  <line x1="40" y1="376" x2="${cardW - 40}" y2="376" stroke="#e2e8f0" stroke-width="1" />

  <svg x="${bcX}" y="${bcY}" width="${bcTargetW}" height="${bcTargetH}" viewBox="0 0 ${bcMeta.width} ${bcMeta.height}" preserveAspectRatio="xMidYMid meet">
    ${bcMeta.inner}
  </svg>
</svg>`;
}

export async function svgStringToPngBlob(
    svgString: string,
    width = 960,
    height?: number
): Promise<Blob> {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, 'image/svg+xml');
    const svgEl = doc.documentElement;
    const vb = svgEl.getAttribute('viewBox');

    let srcW = Number(svgEl.getAttribute('width')) || 400;
    let srcH = Number(svgEl.getAttribute('height')) || 200;
    if (vb) {
        const parts = vb.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            srcW = parts[2];
            srcH = parts[3];
        }
    }

    const outW = width;
    const outH = height ?? Math.max(1, Math.round((srcH / srcW) * outW));

    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('Gagal merender SVG ke gambar PNG.'));
            image.src = url;
        });

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Canvas 2D context tidak tersedia.');
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outW, outH);
        ctx.drawImage(img, 0, 0, outW, outH);

        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('Gagal membuat file PNG.'));
                },
                'image/png',
                1.0
            );
        });
    } finally {
        URL.revokeObjectURL(url);
    }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function buildSvgByMode(
    qrSvgEl: SVGSVGElement,
    barcodeSvgEl: SVGSVGElement,
    member: Pick<ExportableMember, 'barcodeId' | 'fullName' | 'divisionName' | 'batch'>,
    content: ExportContentMode
): Promise<string> {
    if (content === 'qr') return serializeSvgElement(qrSvgEl);
    if (content === 'barcode') return serializeSvgElement(barcodeSvgEl);
    return buildCombinedCardSvg(qrSvgEl, barcodeSvgEl, member);
}

export async function exportSingleMemberCode(
    qrSvgEl: SVGSVGElement,
    barcodeSvgEl: SVGSVGElement,
    member: Pick<ExportableMember, 'barcodeId' | 'fullName' | 'divisionName' | 'batch'>,
    content: ExportContentMode,
    format: ExportFileFormat
): Promise<string> {
    const svgString = await buildSvgByMode(qrSvgEl, barcodeSvgEl, member, content);
    const filename = formatMemberExportFilename(member, content, format);

    if (format === 'svg') {
        triggerBlobDownload(
            new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }),
            filename
        );
        return filename;
    }

    const targetWidth = content === 'qr' ? 800 : content === 'barcode' ? 900 : 960;
    const pngBlob = await svgStringToPngBlob(svgString, targetWidth);
    triggerBlobDownload(pngBlob, filename);
    return filename;
}

export async function buildBulkZipBlob(
    items: Array<{
        member: ExportableMember;
        qrSvg: SVGSVGElement;
        barcodeSvg: SVGSVGElement;
    }>,
    content: ExportContentMode,
    format: ExportFileFormat,
    onProgress?: (done: number, total: number) => void
): Promise<Blob> {
    const zip = new JSZip();
    const targetWidth = content === 'qr' ? 800 : content === 'barcode' ? 900 : 960;

    for (let i = 0; i < items.length; i++) {
        const { member, qrSvg, barcodeSvg } = items[i];
        const svgString = await buildSvgByMode(qrSvg, barcodeSvg, member, content);
        const filename = formatMemberExportFilename(member, content, format);

        if (format === 'svg') {
            zip.file(filename, svgString);
        } else {
            const pngBlob = await svgStringToPngBlob(svgString, targetWidth);
            zip.file(filename, pngBlob);
        }

        onProgress?.(i + 1, items.length);
    }

    return zip.generateAsync({ type: 'blob' });
}

export function printCardsGrid(svgCards: string[], title = 'Kartu Anggota PreSync'): void {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
        iframe.remove();
        throw new Error('Tidak dapat membuka lembar cetak browser.');
    }

    const cardsHtml = svgCards
        .map((svg) => `<div class="card-item">${svg}</div>`)
        .join('\n');

    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, sans-serif; background: #ffffff; color: #0f172a; }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .card-item {
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .card-item svg {
      width: 100%;
      height: auto;
      max-width: 100%;
      display: block;
    }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`);
    doc.close();

    setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1500);
    }, 250);
}
