import Link from "next/link";
import { notFound } from "next/navigation";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { DISTINCTIONS, KIND_LABEL, SANCTIONS } from "@/lib/discipline";
import { canActOnClass } from "@/lib/vieScolaire";
import Err from "@/components/Err";
import PrintButton from "@/components/PrintButton";
import ConfirmButton from "@/components/ConfirmButton";
import SubmitOnce from "@/components/SubmitOnce";
import { justifyAbsence, recordIncident, voidRecord } from "../../actions";

const c = "mt-1 w-full rounded border p-2 text-sm", fd = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });
export default async function StudentLife(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await authorize("absences", "read");
  const en = await db.enrollment.findFirst({ where: { id: params.id, ...enrollmentScope(user) }, include: { student: true, classroom: true, year: true } });
  if (!en) notFound();
  const family = user.role === "PARENT" || user.role === "STUDENT";
  const recs = await db.absence.findMany({ where: { enrollment: { studentId: en.studentId }, ...(family ? { voidedAt: null } : {}) }, include: { enrollment: { include: { year: true } } }, orderBy: { date: "desc" } });
  const live = recs.filter((r) => !r.voidedAt), n = (k: string) => live.filter((r) => r.kind === k).length, unj = live.filter((r) => r.kind === "ABSENCE" && !r.justified).length;
  const edit = can(user.role, "absences", "update"), add = can(user.role, "absences", "create") && !family && (await canActOnClass(user, en.classroomId));
  const canSanction = can(user.role, "absences", "update"), heavy = user.role === "CENSEUR" || user.role === "ADMIN";
  return (
    <article className="max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden"><Link href="/vie-scolaire" className="text-sm underline">← Vie scolaire</Link>{can(user.role, "absences", "print") && <PrintButton label="Imprimer le relevé" />}</div>
      <Err msg={searchParams.error} />
      <div className="rounded-lg border bg-white p-5">
        <header className="mb-3 border-b pb-2"><div className="text-lg font-bold">Relevé de vie scolaire</div><div className="text-sm text-slate-600">{en.student.lastName} {en.student.firstName} · matricule {en.student.matricule} · {en.classroom.name} · {en.year.label}</div></header>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">{[["Absences", n("ABSENCE")], ["non justifiées", unj], ["Retards", n("LATE")], ["Sanctions / avert.", n("SANCTION") + n("WARNING")], ["Distinctions", n("DISTINCTION")]].map(([l, v]) => <div key={String(l)} className="rounded border p-3"><div className="text-lg font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
        <table className="w-full text-sm"><thead className="text-left"><tr className="border-b"><th className="py-1">Date</th><th>Type</th><th>Détail</th><th>Justification</th><th className="print:hidden"></th></tr></thead><tbody>
          {recs.map((r) => { const att = r.kind === "ABSENCE" || r.kind === "LATE"; return (
            <tr key={r.id} className={`border-b align-top ${r.voidedAt ? "text-slate-400" : ""}`}><td className="py-1 whitespace-nowrap">{fd(r.date)}<div className="text-xs">{r.enrollment.year.label}</div></td><td className={r.voidedAt ? "line-through" : ""}>{KIND_LABEL[r.kind]}</td>
              <td>{[r.sanction, r.reason, r.lateMinutes ? `${r.lateMinutes} min` : ""].filter(Boolean).join(" · ")}{r.voidedAt && <div className="text-xs">ANNULÉE : {r.voidReason}</div>}</td>
              <td>{att && !r.voidedAt ? (r.justified ? <span className="text-green-700">Justifiée{r.justification ? " : " + r.justification : ""}</span> : edit ? (<form action={justifyAbsence} className="flex gap-1 print:hidden"><input type="hidden" name="id" value={r.id} /><input name="reason" required minLength={3} placeholder="Motif" className="w-28 rounded border p-1 text-xs" /><button className="rounded border px-2 text-xs">Justifier</button></form>) : "À justifier") : ""}</td>
              <td className="print:hidden">{edit && !r.voidedAt && (<form action={voidRecord} className="flex gap-1"><input type="hidden" name="id" value={r.id} /><input name="reason" required minLength={5} placeholder="Motif" className="w-24 rounded border p-1 text-xs" /><ConfirmButton message="Annuler cette saisie ?" className="rounded border border-red-300 px-2 text-xs text-red-700">Annuler</ConfirmButton></form>)}</td></tr>); })}
          {!recs.length && <tr><td colSpan={5} className="py-3 text-slate-500">Aucune saisie.</td></tr>}</tbody></table>
      </div>
      {add && (
        <form action={recordIncident} className="mt-5 grid gap-3 rounded-lg border bg-white p-4 print:hidden sm:grid-cols-3"><input type="hidden" name="enrollmentId" value={en.id} /><h2 className="font-semibold sm:col-span-3">Avertissement, sanction ou distinction</h2>
          <label className="text-sm">Type<select name="kind" className={c}><option value="WARNING">Avertissement</option>{canSanction && <option value="SANCTION">Sanction</option>}<option value="DISTINCTION">Distinction</option></select></label>
          <label className="text-sm">Sanction ou distinction<select name="type" defaultValue="" className={c}><option value="">—</option><optgroup label="Sanctions">{SANCTIONS.filter((s) => heavy || !s.startsWith("Exclusion")).map((s) => <option key={s}>{s}</option>)}</optgroup><optgroup label="Distinctions">{DISTINCTIONS.map((s) => <option key={s}>{s}</option>)}</optgroup></select></label>
          <label className="text-sm">Date<input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} max={new Date().toISOString().slice(0, 10)} className={c} /></label>
          <label className="text-sm sm:col-span-3">Faits ou motif<textarea name="reason" required minLength={5} maxLength={300} rows={2} className={c} /></label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="notify" defaultChecked /> Prévenir les parents (notification et SMS en file)</label>
          <div className="sm:col-span-1"><SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</SubmitOnce></div></form>)}
    </article>
  );
}
