import { NextResponse, type NextRequest } from "next/server";
import { allowed, audit, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cell } from "@/lib/csv";
import { KIND_LABEL } from "@/lib/discipline";
import { recordScope } from "@/lib/vieScolaire";

export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !await allowed(u, "absences", "export")) return new NextResponse("Forbidden", { status: 403 });
  const p = req.nextUrl.searchParams, dt = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : undefined), from = dt(p.get("from")), to = dt(p.get("to")), kind = p.get("kind");
  const rows = await db.absence.findMany({
    where: { AND: [recordScope(u), ...(p.get("classroom") ? [{ enrollment: { classroomId: p.get("classroom")! } }] : []), ...(kind && KIND_LABEL[kind] ? [{ kind: kind as "ABSENCE" }] : []), ...(from || to ? [{ date: { gte: from, lte: to } }] : [])] },
    include: { enrollment: { include: { student: true, classroom: true } } }, orderBy: { date: "desc" }, take: 20000,
  });
  const head = ["Date", "Matricule", "Nom", "Prénoms", "Classe", "Type", "Détail", "Minutes de retard", "Justifiée", "Justification", "Statut"];
  const lines = rows.map((r) => [r.date.toISOString().slice(0, 10), r.enrollment.student.matricule, r.enrollment.student.lastName, r.enrollment.student.firstName, r.enrollment.classroom.name, KIND_LABEL[r.kind], [r.sanction, r.reason].filter(Boolean).join(" · "), r.lateMinutes ?? "", r.kind === "ABSENCE" || r.kind === "LATE" ? (r.justified ? "oui" : "non") : "", r.justification ?? "", r.voidedAt ? "ANNULÉE : " + r.voidReason : ""].map(cell).join(";"));
  await audit({ userId: u.id, action: "EXPORT", entity: "Absence", after: { rows: rows.length } });
  return new NextResponse("\ufeff" + [head.map(cell).join(";"), ...lines].join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="vie-scolaire.csv"', "Cache-Control": "private, no-store" } });
}
