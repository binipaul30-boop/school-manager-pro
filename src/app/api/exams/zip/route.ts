import { readFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import JSZip from "jszip";
import { allowed, audit, currentUser } from "@/lib/auth";
import { docPath, permittedDocs } from "@/lib/examFiles";
import { safeName } from "@/lib/exams";

const MAX_ZIP = 150 * 1024 * 1024;
export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !await allowed(u, "examDocs", "export")) return new NextResponse("Forbidden", { status: 403 });
  const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const { docs, denied } = await permittedDocs(u, ids);
  const back = (m: string) => NextResponse.redirect(new URL(`/examens/bibliotheque?error=${encodeURIComponent(m)}`, req.url), 303);
  if (!docs.length) return back("Aucun document accessible dans la sélection.");
  if (docs.reduce((a, d) => a + d.size, 0) > MAX_ZIP) return back("Sélection trop volumineuse (150 Mo maximum) : exportez en plusieurs fois.");
  const zip = new JSZip(), used = new Set<string>();
  for (const d of docs) {
    let name = `${safeName(d.exam.classroom.name)}/${safeName(d.exam.subject.name)}/${d.name}`, n = 1;
    while (used.has(name)) name = `${safeName(d.exam.classroom.name)}/${safeName(d.exam.subject.name)}/${n++}-${d.name}`;
    used.add(name);
    try { zip.file(name, await readFile(docPath(d))); } catch { /* fichier manquant : ignoré */ }
  }
  await audit({ userId: u.id, action: "EXPORT_ZIP", entity: "Exam", after: { documents: docs.length, refused: denied } });
  const body = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return new NextResponse(body as BodyInit, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="sujets-${new Date().toISOString().slice(0, 10)}.zip"`, "Cache-Control": "private, no-store" } });
}
