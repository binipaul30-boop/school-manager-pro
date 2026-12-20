import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cell } from "@/lib/csv";
import { FIELD_LABEL } from "@/lib/import/columns";
import type { Issue } from "@/lib/import/validate";

const LV: Record<string, string> = { error: "Erreur", duplicate: "Doublon ignoré", warning: "Avertissement" };
export async function GET(_: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const u = await currentUser();
  if (!u) return new NextResponse("Unauthorized", { status: 401 });
  const job = await db.importJob.findUnique({ where: { id: params.id } });
  if (!job || (job.createdById !== u.id && u.role !== "ADMIN")) return new NextResponse("Not found", { status: 404 });
  const issues = (job.issues as unknown as Issue[]).slice().sort((a, b) => a.line - b.line);
  const body = "\ufeff" + [["Ligne", "Niveau", "Colonne", "Message"], ...issues.map((i) => [i.line, LV[i.level], i.field ? FIELD_LABEL[i.field] ?? i.field : "", i.message])].map((r) => r.map(cell).join(";")).join("\r\n");
  return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="rapport-import-${job.type}.csv"`, "Cache-Control": "private, no-store" } });
}
