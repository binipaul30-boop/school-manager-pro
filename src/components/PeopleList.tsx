import Link from "next/link";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { BASE, RES, WSTATUS, nameWhere, type Kind } from "@/lib/people";
import PersonForm from "./PersonForm";

type SP = { q?: string; error?: string };
export default async function PeopleList({ kind, sp }: { kind: Kind; sp: SP }) {
  const user = await authorize(RES[kind], "read");
  const q = sp.q?.trim(), where = nameWhere(q) as object;
  const year = await db.academicYear.findFirst({ where: { current: true } });
  const rows = kind === "teacher"
    ? await db.teacher.findMany({ where, orderBy: { lastName: "asc" }, include: { classSubjects: { where: { classroom: { yearId: year?.id } }, select: { weeklyHours: true, classroomId: true } } } })
    : await db.staff.findMany({ where, orderBy: { lastName: "asc" } });
  const title = kind === "teacher" ? "Enseignants" : "Personnel administratif";
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">{title}</h1>
      <p className="mb-3 text-sm text-slate-500">{rows.length} personne(s)</p>
      <form className="mb-3 flex gap-2"><input name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" className="rounded border p-2" /><button className="rounded border px-3">Rechercher</button></form>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Matricule</th><th>Nom et prénoms</th><th>{kind === "teacher" ? "Classes · heures / sem." : "Fonction"}</th><th>Statut</th></tr></thead><tbody>
        {rows.map((r) => { const t = r as unknown as { classSubjects?: { weeklyHours: number; classroomId: string }[]; function?: string };
          return (<tr key={r.id} className="border-t"><td className="p-3">{r.matricule}</td><td><Link className="text-navy-700 underline" href={`${BASE[kind]}/${r.id}`}>{r.lastName} {r.firstName}</Link></td>
            <td>{kind === "teacher" ? `${new Set(t.classSubjects?.map((s) => s.classroomId)).size} classe(s) · ${t.classSubjects?.reduce((a, s) => a + s.weeklyHours, 0) ?? 0} h` : t.function}</td><td>{WSTATUS[r.status]}</td></tr>); })}
        {!rows.length && <tr><td colSpan={4} className="p-4 text-slate-500">Aucun résultat.</td></tr>}</tbody></table></div>
      {can(user.role, RES[kind], "create") && (<><h2 className="mb-2 font-semibold">Ajouter</h2><PersonForm kind={kind} canSalary={user.role === "ADMIN" || user.role === "DIRECTOR"} error={sp.error} /></>)}
    </>
  );
}
