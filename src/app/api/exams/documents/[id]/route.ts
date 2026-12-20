import { readFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { audit, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canViewDocs } from "@/lib/examAccess";
import { docPath } from "@/lib/examFiles";
import { INLINE_OK, MIME, contentDisposition } from "@/lib/exams";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u = await currentUser();
  if (!u) return new NextResponse("Unauthorized", { status: 401 });
  const d = await db.examDocument.findUnique({ where: { id: params.id }, include: { exam: true } });
  if (!d || !(await canViewDocs(u, d.exam, d))) return new NextResponse("Not found", { status: 404 });   // même réponse : on ne révèle pas l'existence
  const download = req.nextUrl.searchParams.get("dl") === "1", inline = !download && INLINE_OK.has(d.ext);
  let buf: Buffer;
  try { buf = await readFile(docPath(d)); } catch { return new NextResponse("Fichier introuvable", { status: 404 }); }
  await audit({ userId: u.id, action: download ? "DOWNLOAD_DOC" : "VIEW_DOC", entity: "Exam", entityId: d.examId, after: { name: d.name } });
  return new NextResponse(new Uint8Array(buf), { headers: {
    "Content-Type": MIME[d.ext] ?? "application/octet-stream", "Content-Disposition": contentDisposition(d.name, inline), "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'", "Cache-Control": "private, no-store" } });
}
