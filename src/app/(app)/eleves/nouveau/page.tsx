import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import StudentForm from "@/components/StudentForm";

export default async function NewStudent() {
  await authorize("students", "create");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const rooms = await db.classroom.findMany({ where: { yearId: year.id }, include: { level: true, _count: { select: { enrollments: { where: { status: { in: ["ENROLLED", "PENDING"] } } } } } }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] });
  return (<><h1 className="mb-1 text-2xl font-bold text-navy-800">Nouvelle inscription</h1><p className="mb-6 text-sm text-slate-500">Année scolaire {year.label} · le matricule est attribué automatiquement</p>
    <StudentForm rooms={rooms.map((r) => ({ id: r.id, name: r.name, free: r.capacity - r._count.enrollments }))} /></>);
}
