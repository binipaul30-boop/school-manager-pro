import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";

const PAGE = 25;
const LABEL: Record<string, string> = { ENROLLED: "Inscrit", PENDING: "En attente", REFUSED: "Refusé", WITHDRAWN: "Retiré" };
type SP = { q?: string; classe?: string; statut?: string; page?: string; ok?: string };

export default async function Students(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const user = await authorize("students", "read");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const q = sp.q?.trim();
  const where: Prisma.EnrollmentWhereInput = {
    yearId: year.id, student: { deletedAt: null }, ...enrollmentScope(user),
    ...(sp.classe ? { classroomId: sp.classe } : {}), ...(sp.statut ? { status: sp.statut as "ENROLLED" } : {}),
    ...(q ? { student: { deletedAt: null, OR: [{ lastName: { contains: q, mode: "insensitive" } }, { firstName: { contains: q, mode: "insensitive" } }, { matricule: { contains: q, mode: "insensitive" } }] } } : {}),
  };
  const page = Math.max(1, Number(sp.page) || 1);
  const [rows, total, rooms] = await Promise.all([
    db.enrollment.findMany({ where, include: { student: true, classroom: true }, orderBy: [{ classroom: { name: "asc" } }, { student: { lastName: "asc" } }], skip: (page - 1) * PAGE, take: PAGE }),
    db.enrollment.count({ where }),
    db.classroom.findMany({ where: { yearId: year.id }, orderBy: { name: "asc" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => new URLSearchParams({ ...(q ? { q } : {}), ...(sp.classe ? { classe: sp.classe } : {}), ...(sp.statut ? { statut: sp.statut } : {}), page: String(p) }).toString();
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Élèves et inscriptions</h1>
      <p className="mb-4 text-sm text-slate-500">Année {year.label} · {total} dossier(s)</p>
      {sp.ok && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-800">{sp.ok} élève(s) réinscrit(s) dans la nouvelle année.</p>}
      <form className="mb-3 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" className="rounded border p-2" />
        <select name="classe" defaultValue={sp.classe ?? ""} className="rounded border p-2"><option value="">Toutes les classes</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select name="statut" defaultValue={sp.statut ?? ""} className="rounded border p-2"><option value="">Tous les statuts</option>{Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="rounded border px-3">Filtrer</button>
        {can(user.role, "enrollments", "create") && <Link href="/eleves/nouveau" className="rounded bg-navy-700 px-3 py-2 text-white">Nouvelle inscription</Link>}
        {can(user.role, "enrollments", "validate") && <Link href="/eleves/passage" className="rounded border px-3 py-2">Passage de classe</Link>}
        {can(user.role, "students", "export") && <a href={`/api/eleves/export?${qs(1)}`} className="rounded border px-3 py-2">Exporter (CSV)</a>}
      </form>
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Matricule</th><th>Nom et prénoms</th><th>Classe</th><th>Statut</th></tr></thead>
          <tbody>{rows.map((r) => (<tr key={r.id} className="border-t"><td className="p-3">{r.student.matricule}</td><td><Link className="text-navy-700 underline" href={`/eleves/${r.studentId}`}>{r.student.lastName} {r.student.firstName}</Link></td><td>{r.classroom.name}</td><td>{LABEL[r.status]}</td></tr>))}
            {!rows.length && <tr><td colSpan={4} className="p-4 text-slate-500">Aucun élève.</td></tr>}</tbody></table>
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm">
        {page > 1 && <Link href={`/eleves?${qs(page - 1)}`} className="underline">Précédent</Link>}<span>Page {page} / {pages}</span>{page < pages && <Link href={`/eleves?${qs(page + 1)}`} className="underline">Suivant</Link>}
      </div>
    </>
  );
}
