import Link from "next/link";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import Err from "@/components/Err";
import { createClassroom } from "./actions";

export default async function Classes(props: { searchParams: Promise<{ year?: string; error?: string }> }) {
  const sp = await props.searchParams;
  const user = await authorize("classes", "read");
  const years = await db.academicYear.findMany({ orderBy: { startsOn: "desc" } });
  const year = years.find((y) => y.id === sp.year) ?? years.find((y) => y.current) ?? years[0];
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire. Créez-en une dans « Années scolaires ».</p>;
  const [rooms, levels, spaces, teachers, counts] = await Promise.all([
    db.classroom.findMany({ where: { yearId: year.id }, include: { level: true, room: true, headTeacher: true }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] }),
    db.level.findMany({ orderBy: { rank: "asc" } }), db.room.findMany({ orderBy: { code: "asc" } }),
    db.teacher.findMany({ where: { status: "ACTIVE" }, orderBy: { lastName: "asc" } }),
    db.enrollment.groupBy({ by: ["classroomId"], where: { yearId: year.id, status: { in: ["ENROLLED", "PENDING"] } }, _count: true }),
  ]);
  const n = new Map(counts.map((c) => [c.classroomId, c._count]));
  const total = [...n.values()].reduce((a, b) => a + b, 0);
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Classes et effectifs</h1>
      <p className="mb-3 text-sm text-slate-500">{rooms.length} classe(s) · {total} élève(s) · année {year.label}</p>
      <form className="mb-3 flex gap-2 text-sm"><select name="year" defaultValue={year.id} className="rounded border p-2">{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select><button className="rounded border px-3">Afficher</button></form>
      <Err msg={sp.error} />
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Classe</th><th>Niveau</th><th>Effectif</th><th>Professeur principal</th><th>Salle</th></tr></thead><tbody>
        {rooms.map((c) => { const k = n.get(c.id) ?? 0; return (<tr key={c.id} className="border-t"><td className="p-3"><Link className="text-navy-700 underline" href={`/classes/${c.id}`}>{c.name}</Link>{c.series ? ` · série ${c.series}` : ""}</td><td>{c.level.code}</td>
          <td className={k > c.capacity ? "font-semibold text-red-700" : ""}>{k} / {c.capacity}</td><td>{c.headTeacher ? `${c.headTeacher.lastName} ${c.headTeacher.firstName}` : "—"}</td><td>{c.room?.code ?? "—"}</td></tr>); })}
        {!rooms.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucune classe pour cette année.</td></tr>}</tbody></table></div>
      {can(user.role, "classes", "create") && (
        <form action={createClassroom} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-3"><input type="hidden" name="yearId" value={year.id} /><h2 className="font-semibold sm:col-span-3">Créer une classe</h2>
          <label className="text-sm">Niveau<select name="levelId" required defaultValue="" className="mt-1 w-full rounded border p-2"><option value="" disabled>Choisir</option>{levels.map((l) => <option key={l.id} value={l.id}>{l.code}</option>)}</select></label>
          <label className="text-sm">Nom<input name="name" placeholder="6e A" required className="mt-1 w-full rounded border p-2" /></label>
          <label className="text-sm">Série / option<input name="series" placeholder="A, C, D…" className="mt-1 w-full rounded border p-2" /></label>
          <label className="text-sm">Capacité<input name="capacity" type="number" min="1" max="120" defaultValue="50" required className="mt-1 w-full rounded border p-2" /></label>
          <label className="text-sm">Salle<select name="roomId" defaultValue="" className="mt-1 w-full rounded border p-2"><option value="">—</option>{spaces.map((s) => <option key={s.id} value={s.id}>{s.code} ({s.capacity})</option>)}</select></label>
          <label className="text-sm">Professeur principal<select name="headTeacherId" defaultValue="" className="mt-1 w-full rounded border p-2"><option value="">—</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select></label>
          <div className="sm:col-span-3"><button className="rounded bg-navy-700 px-4 py-2 text-white">Créer la classe</button></div></form>)}
    </>
  );
}
