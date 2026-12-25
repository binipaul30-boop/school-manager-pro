import { readFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { allowed, audit, currentUser } from "@/lib/auth";
import { docPath, permittedDocs } from "@/lib/examFiles";
import { mergeToPdf } from "@/lib/pdfMerge";

export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !await allowed(u, "examDocs", "export")) return new NextResponse("Forbidden", { status: 403 });
  const { docs } = await permittedDocs(u, (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean));
  const back = (m: string) => NextResponse.redirect(new URL(`/examens/bibliotheque?error=${encodeURIComponent(m)}`, req.url), 303);
  if (!docs.length) return back("Aucun document accessible dans la sélection.");
  const items = [];
  for (const d of docs) { try { items.push({ bytes: new Uint8Array(await readFile(docPath(d))), ext: d.ext }); } catch { /* manquant */ } }
  const r = await mergeToPdf(items);
  if (!r.pages) return back("Rien à fusionner : seuls les PDF, JPG et PNG peuvent être regroupés (Word, Excel et PowerPoint ne sont pas convertis).");
  await audit({ userId: u.id, action: "MERGE_PDF", entity: "Exam", after: { documents: docs.length, pages: r.pages, skipped: r.skipped } });
  return new NextResponse(r.bytes as BodyInit, { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="sujets-fusionnes.pdf"', "X-Skipped-Files": String(r.skipped), "Cache-Control": "private, no-store" } });
}
