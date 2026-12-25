import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { RES, type Kind } from "@/lib/people";
import PersonForm from "./PersonForm";

export default async function PersonEdit({ kind, id, error }: { kind: Kind; id: string; error?: string }) {
  const user = await authorize(RES[kind], "read");
  const p = kind === "teacher"
    ? await db.teacher.findUnique({ where: { id }, include: { classSubjects: { where: { classroom: { year: { current: true } } }, include: { classroom: true, subject: true }, orderBy: { classroom: { name: "asc" } } }, headOf: { where: { year: { current: true } } } } })
    : await db.staff.findUnique({ where: { id } });
  if (!p) notFound();
  const money = user.role === "ADMIN" || user.role === "DIRECTOR", t = p as unknown as { classSubjects?: { id: string; weeklyHours: number; coef: number; classroom: { name: string }; subject: { name: string } }[]; headOf?: { name: string }[] };
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">{p.lastName} {p.firstName}</h1>
      <p className="mb-4 text-sm text-slate-500">Matricule {p.matricule}</p>
      {kind === "teacher" && t.classSubjects && (<div className="mb-5 max-w-3xl"><h2 className="mb-2 font-semibold">Classes attribuées (année courante)</h2>
        {t.headOf?.length ? <p className="mb-2 text-sm">Professeur principal de : {t.headOf.map((h) => h.name).join(", ")}</p> : null}
        <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Classe</th><th>Matière</th><th>Heures / sem.</th></tr></thead><tbody>
          {t.classSubjects.map((s) => (<tr key={s.id} className="border-t"><td className="p-3">{s.classroom.name}</td><td>{s.subject.name}</td><td>{s.weeklyHours}</td></tr>))}
          {!t.classSubjects.length && <tr><td colSpan={3} className="p-4 text-slate-500">Aucune attribution. Elles se font depuis la fiche de chaque classe.</td></tr>}</tbody></table></div>
        <p className="mt-1 text-sm">Volume horaire total : <b>{t.classSubjects.reduce((a, s) => a + s.weeklyHours, 0)} h / semaine</b></p></div>)}
      {can(user.role, RES[kind], "update") ? <PersonForm kind={kind} p={p as never} canSalary={money} error={error} /> : <p className="text-sm text-slate-500">Consultation seule.</p>}
    </>
  );
}
