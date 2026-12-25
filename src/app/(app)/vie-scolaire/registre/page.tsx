import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { KIND_LABEL } from "@/lib/discipline";
import { recordScope } from "@/lib/vieScolaire";
import Err from "@/components/Err";
import ConfirmButton from "@/components/ConfirmButton";
import { justifyAbsence, voidRecord } from "../actions";

type SP = { classroom?: string; kind?: string; status?: string; from?: string; to?: string; q?: string; error?: string };
export default async function Register(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const user = await authorize("absences", "read");
  if (user.role === "PARENT" || user.role === "STUDENT") return <p className="rounded bg-slate-100 p-4 text-sm">Consultez le dossier de votre enfant depuis « Vie scolaire ».</p>;
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const rooms = await db.classroom.findMany({ where: { yearId: year.id }, orderBy: { name: "asc" } });
  const dt = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : undefined), from = dt(sp.from), to = dt(sp.to);
  const where: Prisma.AbsenceWhereInput = { AND: [recordScope(user), { enrollment: { yearId: year.id, ...(sp.classroom ? { classroomId: sp.classroom } : {}), ...(sp.q ? { student: { OR: [{ lastName: { contains: sp.q, mode: "insensitive" } }, { firstName: { contains: sp.q, mode: "insensitive" } }] } } : {}) } },
    ...(sp.kind && KIND_LABEL[sp.kind] ? [{ kind: sp.kind as "ABSENCE" }] : []), ...(sp.status === "unjustified" ? [{ justified: false, kind: { in: ["ABSENCE", "LATE"] as ("ABSENCE" | "LATE")[] } }] : sp.status === "justified" ? [{ justified: true }] : []), ...(from || to ? [{ date: { gte: from, lte: to } }] : [])] };
  const rows = await db.absence.findMany({ where, include: { enrollment: { include: { student: true, classroom: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 200 });
  const edit = can(user.role, "absences", "update"), back = "/vie-scolaire/registre";
  const qs = new URLSearchParams(Object.entries({ classroom: sp.classroom, kind: sp.kind, from: sp.from, to: sp.to }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/vie-scolaire" className="underline">← Vie scolaire</Link></p>
      <h1 className="mb-3 text-2xl font-bold text-navy-800">Registre des absences et de la discipline</h1><Err msg={sp.error} />
      <form className="mb-4 flex flex-wrap gap-2 text-sm"><input name="q" defaultValue={sp.q} placeholder="Élève" className="rounded border p-2" />
        <select name="classroom" defaultValue={sp.classroom ?? ""} className="rounded border p-2"><option value="">Toutes les classes</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select name="kind" defaultValue={sp.kind ?? ""} className="rounded border p-2"><option value="">Tous les types</option>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} className="rounded border p-2"><option value="">Toutes</option><option value="unjustified">À justifier</option><option value="justified">Justifiées</option></select>
        <input type="date" name="from" defaultValue={sp.from} className="rounded border p-2" /><input type="date" name="to" defaultValue={sp.to} className="rounded border p-2" /><button className="rounded border px-3">Filtrer</button>
        {can(user.role, "absences", "export") && <a className="rounded border px-3 py-2" href={`/api/vie-scolaire/export?${qs}`}>Exporter (CSV)</a>}</form>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Date</th><th>Élève</th><th>Type</th><th>Détail</th><th>Justification</th><th></th></tr></thead><tbody>
        {rows.map((r) => { const att = r.kind === "ABSENCE" || r.kind === "LATE"; return (
          <tr key={r.id} className={`border-t align-top ${r.voidedAt ? "text-slate-400" : ""}`}><td className="p-3 whitespace-nowrap">{r.date.toLocaleDateString("fr-FR", { timeZone: "UTC" })}</td>
            <td><Link className="underline" href={`/vie-scolaire/eleve/${r.enrollmentId}`}>{r.enrollment.student.lastName} {r.enrollment.student.firstName}</Link><div className="text-xs">{r.enrollment.classroom.name}</div></td>
            <td className={r.voidedAt ? "line-through" : ""}>{KIND_LABEL[r.kind]}</td><td>{[r.sanction, r.reason, r.lateMinutes ? `${r.lateMinutes} min` : ""].filter(Boolean).join(" · ")}{r.voidedAt && <div className="text-xs">ANNULÉE : {r.voidReason}</div>}</td>
            <td>{att && !r.voidedAt ? (r.justified ? <span className="text-green-700">Justifiée : {r.justification}</span> : edit ? (<form action={justifyAbsence} className="flex gap-1"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} /><input name="reason" required minLength={3} placeholder="Motif (certificat…)" className="w-36 rounded border p-1 text-xs" /><button className="rounded border px-2 text-xs">Justifier</button></form>) : "Non justifiée") : ""}</td>
            <td className="p-2">{edit && !r.voidedAt && (<form action={voidRecord} className="flex gap-1"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} /><input name="reason" required minLength={5} placeholder="Motif" className="w-24 rounded border p-1 text-xs" /><ConfirmButton message="Annuler cette saisie ? Elle restera visible et tracée." className="rounded border border-red-300 px-2 text-xs text-red-700">Annuler</ConfirmButton></form>)}</td></tr>); })}
        {!rows.length && <tr><td colSpan={6} className="p-4 text-slate-500">Aucune saisie.</td></tr>}</tbody></table></div>
      {rows.length === 200 && <p className="mt-2 text-sm text-slate-500">200 premières lignes : affinez les filtres ou exportez.</p>}
    </>
  );
}
