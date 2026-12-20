import { NextResponse, type NextRequest } from "next/server";
import { allowed, audit, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cell } from "@/lib/csv";
import { loadRules } from "@/lib/gradesAccess";
import { classReport } from "@/lib/reportCard";

export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !await allowed(u, "reports", "export")) return new NextResponse("Forbidden", { status: 403 });
  const p = req.nextUrl.searchParams, classroomId = p.get("classroom") ?? "", termId = p.get("term") ?? "";
  const term = await db.term.findUnique({ where: { id: termId } }), room = await db.classroom.findUnique({ where: { id: classroomId } });
  if (!term || !room) return new NextResponse("Classe ou trimestre introuvable", { status: 404 });
  const rep = await classReport(classroomId, termId, await loadRules());
  const head = ["Rang", "Matricule", "Nom et prénoms", ...rep.subjects.map((s) => s.subject.name), "Moyenne générale"];
  const lines = [...rep.rows].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).map((r) => [r.rank ?? "", r.matricule, r.name, ...rep.subjects.map((s) => { const v = r.subs.get(s.id); return v === null || v === undefined ? "" : v.toFixed(2); }), r.general === null ? "" : r.general.toFixed(2)].map(cell).join(";"));
  await audit({ userId: u.id, action: "EXPORT", entity: "Classroom", entityId: classroomId, after: { termId, rows: rep.rows.length } });
  return new NextResponse("\ufeff" + [head.map(cell).join(";"), ...lines].join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="resultats-${room.name.replace(/[^\w-]+/g, "_")}-T${term.number}.csv"` } });
}
