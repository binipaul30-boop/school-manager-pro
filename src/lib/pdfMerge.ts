import { PDFDocument } from "pdf-lib";

/** Fusionne des PDF et des images (JPG/PNG) en un seul PDF. Les autres formats et les PDF chiffrés ou illisibles sont comptés comme ignorés. */
export async function mergeToPdf(items: { bytes: Uint8Array; ext: string }[]) {
  const out = await PDFDocument.create();
  let skipped = 0;
  for (const it of items) {
    try {
      if (it.ext === "pdf") { const p = await PDFDocument.load(it.bytes); (await out.copyPages(p, p.getPageIndices())).forEach((pg) => out.addPage(pg)); }
      else if (it.ext === "jpg" || it.ext === "jpeg" || it.ext === "png") {
        const im = it.ext === "png" ? await out.embedPng(it.bytes) : await out.embedJpg(it.bytes);
        const k = Math.min(555 / im.width, 802 / im.height, 1), pg = out.addPage([595, 842]);
        pg.drawImage(im, { x: (595 - im.width * k) / 2, y: (842 - im.height * k) / 2, width: im.width * k, height: im.height * k });
      } else skipped++;
    } catch { skipped++; }
  }
  const pages = out.getPageCount();   // avant save() : pdf-lib ajouterait sinon une page blanche à un document vide
  return { bytes: pages ? await out.save({ addDefaultPage: false }) : new Uint8Array(), pages, skipped };
}
