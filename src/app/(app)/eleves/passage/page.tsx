import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import PromoteForm from "@/components/PromoteForm";

type SP = { from?: string; to?: string };
export default async function Promotion(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  await authorize("enrollments", "validate");
  const cur = await db.academicYear.findFirst({ where: { current: true } });
  if (!cur) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const [years, rooms] = await Promise.all([
    db.academicYear.findMany({ where: { archived: false, id: { not: cur.id } }, orderBy: { startsOn: "asc" } }),
    db.classroom.findMany({ where: { yearId: cur.id }, include: { level: true }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] }),
  ]);
  const from = rooms.find((r) => r.id === sp.from), to = years.find((y) => y.id === sp.to) ?? years[0];
  const students = from ? await db.enrollment.findMany({ where: { classroomId: from.id, status: "ENROLLED" }, include: { student: true }, orderBy: { student: { lastName: "asc" } } }) : [];
  const target = to && from ? await db.classroom.findMany({ where: { yearId: to.id }, include: { level: true }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] }) : [];
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Passage de classe et réinscription</h1>
      <p className="mb-4 text-sm text-slate-500">Les arriérés de scolarité sont reportés sur la nouvelle inscription. Créez d’abord l’année suivante et ses classes.</p>
      {!years.length && <p className="mb-4 rounded bg-amber-50 p-3 text-sm">Aucune année suivante n’existe : créez-la avant de continuer.</p>}
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="from" defaultValue={from?.id ?? ""} className="rounded border p-2"><option value="">Classe actuelle…</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select name="to" defaultValue={to?.id ?? ""} className="rounded border p-2">{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select>
        <button className="rounded border px-3">Afficher</button>
      </form>
      {from && to && (
        <PromoteForm toYearId={to.id} students={students.map((e) => ({ id: e.id, name: `${e.student.lastName} ${e.student.firstName}` }))}
          upRooms={target.filter((c) => c.level.rank === from.level.rank + 1).map((c) => ({ id: c.id, name: c.name }))}
          sameRooms={target.filter((c) => c.level.rank === from.level.rank).map((c) => ({ id: c.id, name: c.name }))} />
      )}
    </>
  );
}
