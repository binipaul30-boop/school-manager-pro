import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { canSeeStudent } from "@/lib/access";
import { balanceOf } from "@/lib/fees";
import PrintButton from "@/components/PrintButton";
import { archiveStudent, uploadPhoto, validateEnrollment } from "../actions";

const fd = (d: Date | null) => (d ? d.toLocaleDateString("fr-FR") : "—");
const ST: Record<string, string> = { ENROLLED: "Inscrit", PENDING: "En attente de validation", REFUSED: "Refusé", WITHDRAWN: "Retiré" };
const DEC: Record<string, string> = { PROMOTED: "Admis en classe supérieure", REPEAT: "Redouble", EXCLUDED: "Exclu" };

export default async function StudentFile(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await authorize("students", "read");
  if (!(await canSeeStudent(user, params.id))) notFound();
  const s = await db.student.findFirst({ where: { id: params.id, deletedAt: null }, include: { guardians: { include: { guardian: true } }, enrollments: { include: { year: true, classroom: true }, orderBy: { year: { startsOn: "desc" } } } } });
  if (!s) notFound();
  const showMoney = can(user.role, "finance", "read") && user.role !== "STUDENT";
  const cur = s.enrollments.find((e) => e.year.current);
  const balance = showMoney && cur ? await db.$transaction((tx) => balanceOf(tx, cur.id)) : null;
  const row = (a: string, b: React.ReactNode) => (<tr className="border-t"><th className="w-1/3 p-2 text-left font-medium text-slate-600">{a}</th><td className="p-2">{b}</td></tr>);
  return (
    <article className="max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <h1 className="text-2xl font-bold text-navy-800">Dossier de l’élève</h1>
        {can(user.role, "students", "print") && <PrintButton />}
      </div>
      {searchParams.error && <p role="alert" className="mb-3 rounded bg-red-50 p-3 text-sm text-red-700">{searchParams.error}</p>}
      <div className="rounded-lg border bg-white p-5">
        <header className="mb-4 border-b pb-3 text-center"><div className="text-lg font-bold">FICHE DE L’ÉLÈVE</div>{cur && <div className="text-sm text-slate-500">Année scolaire {cur.year.label}</div>}</header>
        <div className="flex gap-5">
          <div className="h-36 w-28 shrink-0 overflow-hidden rounded border bg-slate-50 text-center text-xs text-slate-400">
            {s.photoPath ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/photos/${s.id}`} alt="Photo de l’élève" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center">Photo</div>}
          </div>
          <table className="w-full text-sm"><tbody>
            {row("Matricule", s.matricule)}{row("Nom et prénoms", `${s.lastName} ${s.firstName}`)}{row("Sexe", s.sex === "M" ? "Masculin" : "Féminin")}
            {row("Naissance", `${fd(s.birthDate)}${s.birthPlace ? " à " + s.birthPlace : ""}`)}{row("Nationalité", s.nationality)}{row("Adresse", s.address ?? "—")}{row("Contact", s.phone ?? "—")}
            {row("Classe", cur ? cur.classroom.name : "—")}{row("Établissement d’origine", s.previousSchool ?? "—")}{row("Dernière classe", s.lastClass ?? "—")}
          </tbody></table>
        </div>
        <h2 className="mb-1 mt-5 font-semibold">Parents et tuteurs</h2>
        <table className="w-full text-sm"><tbody>{s.guardians.map((g) => row(g.guardian.relation ?? "Tuteur", `${g.guardian.name} · ${g.guardian.phone}`))}</tbody></table>
        <h2 className="mb-1 mt-5 font-semibold">Historique des inscriptions</h2>
        <table className="w-full text-sm"><thead className="text-left text-slate-500"><tr><th className="p-2">Année</th><th>Classe</th><th>Statut</th><th>Décision</th></tr></thead>
          <tbody>{s.enrollments.map((e) => (<tr key={e.id} className="border-t"><td className="p-2">{e.year.label}</td><td>{e.classroom.name}</td><td>{ST[e.status]}</td><td>{e.decision ? DEC[e.decision] : "—"}</td></tr>))}</tbody></table>
        {balance !== null && <p className="mt-4 text-sm"><b>Situation financière :</b> {balance > 0 ? `reste à payer ${balance.toLocaleString("fr-FR")} FCFA` : "soldée"}</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-3 print:hidden">
        {can(user.role, "students", "update") && (
          <form action={uploadPhoto} className="flex items-center gap-2"><input type="hidden" name="studentId" value={s.id} /><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="text-sm" required /><button className="rounded border px-3 py-1 text-sm">Enregistrer la photo</button></form>)}
        {cur?.status === "PENDING" && can(user.role, "enrollments", "validate") && (
          <form action={validateEnrollment}><input type="hidden" name="enrollmentId" value={cur.id} /><button className="rounded bg-navy-700 px-3 py-1 text-sm text-white">Valider l’inscription</button></form>)}
        {can(user.role, "students", "delete") && (
          <form action={archiveStudent}><input type="hidden" name="studentId" value={s.id} /><button className="rounded border border-red-300 px-3 py-1 text-sm text-red-700">Archiver le dossier</button></form>)}
      </div>
    </article>
  );
}
