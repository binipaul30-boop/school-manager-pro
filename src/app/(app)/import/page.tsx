import { requireFeature } from "@/lib/auth";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import ImportForm from "@/components/ImportForm";

const T: Record<string, string> = { students: "Élèves", teachers: "Enseignants", staff: "Personnel" }, ST: Record<string, string> = { PREVIEW: "Aperçu (non importé)", COMMITTED: "Importé", CANCELLED: "Annulé" };
export default async function ImportPage() {
  await requireFeature("import");
  const user = await requireUser();
  const types = [...(can(user.role, "students", "create") && can(user.role, "enrollments", "create") ? ["students"] : []), ...(can(user.role, "teachers", "create") ? ["teachers"] : []), ...(can(user.role, "staff", "create") ? ["staff"] : [])];
  if (!types.length) return <p className="rounded bg-slate-100 p-4 text-sm">L’import de données est réservé à l’administration et au secrétariat.</p>;
  const jobs = await db.importJob.findMany({ where: user.role === "ADMIN" ? {} : { createdById: user.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, type: true, filename: true, status: true, created: true, createdAt: true, stats: true } });
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Import Excel / CSV</h1>
      <p className="mb-4 max-w-3xl text-sm text-slate-500">Chargez vos listes existantes en trois étapes : analyse du fichier avec rapport d’erreurs, correction si besoin, puis validation. Les doublons sont détectés et ignorés ; une classe pleine ou inconnue est signalée ligne par ligne.</p>
      <div className="mb-4 flex flex-wrap gap-3 text-sm">{types.map((t) => <a key={t} className="rounded border px-3 py-2 underline" href={`/api/import/template?type=${t}`}>Modèle CSV : {T[t]}</a>)}</div>
      <ImportForm types={types} />
      <h2 className="mb-2 mt-8 font-semibold">Derniers imports</h2>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>
        {jobs.map((j) => (<tr key={j.id} className="border-t first:border-0"><td className="p-3">{j.createdAt.toLocaleString("fr-FR")}</td><td>{T[j.type]}</td><td>{j.filename}</td><td>{ST[j.status]}{j.status === "COMMITTED" ? ` : ${j.created}` : ""}</td><td><Link className="underline" href={`/import/${j.id}`}>Rapport</Link></td></tr>))}
        {!jobs.length && <tr><td className="p-4 text-slate-500">Aucun import.</td></tr>}</tbody></table></div>
    </>
  );
}
