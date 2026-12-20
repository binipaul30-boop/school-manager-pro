import { NextResponse, type NextRequest } from "next/server";
import { allowed, audit, currentUser, enrollmentScope } from "@/lib/auth";
import { db } from "@/lib/db";

// Neutralise l'injection de formules (=, +, -, @) à l'ouverture dans Excel.
const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };

export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !await allowed(u, "students", "export")) return new NextResponse("Forbidden", { status: 403 });
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return new NextResponse("Aucune année courante", { status: 409 });
  const p = req.nextUrl.searchParams, q = p.get("q")?.trim();
  const rows = await db.enrollment.findMany({
    where: { yearId: year.id, student: { deletedAt: null, ...(q ? { OR: [{ lastName: { contains: q, mode: "insensitive" } }, { firstName: { contains: q, mode: "insensitive" } }, { matricule: { contains: q, mode: "insensitive" } }] } : {}) },
      ...enrollmentScope(u), ...(p.get("classe") ? { classroomId: p.get("classe")! } : {}), ...(p.get("statut") ? { status: p.get("statut") as "ENROLLED" } : {}) },
    include: { student: { include: { guardians: { include: { guardian: true } } } }, classroom: true }, orderBy: [{ classroom: { name: "asc" } }, { student: { lastName: "asc" } }],
  });
  const head = ["Matricule", "Nom", "Prénoms", "Sexe", "Naissance", "Classe", "Statut", "Parent / tuteur", "Contact parent"];
  const lines = rows.map((r) => { const g = r.student.guardians[0]?.guardian; return [r.student.matricule, r.student.lastName, r.student.firstName, r.student.sex, r.student.birthDate?.toISOString().slice(0, 10), r.classroom.name, r.status, g?.name, g?.phone].map(cell).join(";"); });
  await audit({ userId: u.id, action: "EXPORT", entity: "Student", after: { count: rows.length } });
  return new NextResponse("\ufeff" + [head.map(cell).join(";"), ...lines].join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="eleves-${year.label}.csv"` } });
}
