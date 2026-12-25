import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { canActOnClass } from "@/lib/vieScolaire";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";
import { saveRollCall } from "../actions";

export default async function RollCall(
  props: { searchParams: Promise<{ classroom?: string; date?: string; error?: string; ok?: string }> }
) {
  const sp = await props.searchParams;
  const user = await authorize("absences", "create");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const mine = user.role === "TEACHER" ? { subjects: { some: { teacherId: user.teacherId ?? "none" } } } : {};
  const rooms = await db.classroom.findMany({ where: { yearId: year.id, ...mine }, orderBy: { name: "asc" } });
  const room = rooms.find((r) => r.id === sp.classroom) ?? rooms[0], today = new Date().toISOString().slice(0, 10), date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : today;
  const head = (<form className="mb-4 flex flex-wrap gap-2 text-sm"><select name="classroom" defaultValue={room?.id} className="rounded border p-2">{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><input type="date" name="date" defaultValue={date} max={today} className="rounded border p-2" /><button className="rounded border px-3">Afficher</button></form>);
  if (!room || !(await canActOnClass(user, room.id))) return (<><h1 className="mb-3 text-2xl font-bold text-navy-800">Appel</h1><p className="rounded bg-amber-50 p-4 text-sm">Aucune classe disponible pour votre profil.</p></>);
  const day = new Date(date + "T00:00:00Z"), next = new Date(day.getTime() + 864e5);
  const [ens, recs] = await Promise.all([
    db.enrollment.findMany({ where: { classroomId: room.id, status: "ENROLLED", student: { deletedAt: null } }, include: { student: true }, orderBy: { student: { lastName: "asc" } } }),
    db.absence.findMany({ where: { enrollment: { classroomId: room.id }, kind: { in: ["ABSENCE", "LATE"] }, voidedAt: null, date: { gte: day, lt: next } } }),
  ]);
  const cur = new Map(recs.map((r) => [r.enrollmentId, r]));
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/vie-scolaire" className="underline">← Vie scolaire</Link></p>
      <h1 className="mb-3 text-2xl font-bold text-navy-800">Appel · {room.name}</h1>{head}<Err msg={sp.error} />
      {sp.ok && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-800">Appel enregistré : {sp.ok} nouvelle(s) saisie(s), parents prévenus.</p>}
      <form action={saveRollCall}><input type="hidden" name="classroomId" value={room.id} /><input type="hidden" name="date" value={date} />
        <div className="mb-3 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">N°</th><th>Élève</th><th>Présent</th><th>Absent</th><th>Retard</th><th>Minutes de retard</th></tr></thead><tbody>
          {ens.map((e, i) => { const r = cur.get(e.id), st = r?.kind === "ABSENCE" ? "A" : r?.kind === "LATE" ? "L" : "P"; return (
            <tr key={e.id} className="border-t"><td className="p-3">{i + 1}</td><td>{e.student.lastName} {e.student.firstName}{r?.justified && <span className="ml-2 rounded bg-green-50 px-1 text-xs text-green-800">justifiée</span>}</td>
              {["P", "A", "L"].map((v) => <td key={v}><input type="radio" name={`st_${e.id}`} value={v} defaultChecked={st === v} aria-label={`${e.student.lastName} ${v === "P" ? "présent" : v === "A" ? "absent" : "en retard"}`} /></td>)}
              <td><input name={`min_${e.id}`} type="number" min="1" max="240" defaultValue={r?.lateMinutes ?? ""} className="w-20 rounded border p-1" /></td></tr>); })}
          {!ens.length && <tr><td colSpan={6} className="p-4 text-slate-500">Aucun élève dans cette classe.</td></tr>}</tbody></table></div>
        {!!ens.length && <><p className="mb-3 text-xs text-slate-500">Les parents des élèves absents ou en retard sont prévenus à l’enregistrement (notification et SMS en file). Ré-enregistrer l’appel corrige sans doublon ni nouveau message.</p><SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer l’appel</SubmitOnce></>}</form>
    </>
  );
}
