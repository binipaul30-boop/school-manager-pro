import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { FIELD_LABEL } from "@/lib/import/columns";
import type { Issue, PersonRow, StudentRow } from "@/lib/import/validate";
import Err from "@/components/Err";
import ConfirmButton from "@/components/ConfirmButton";
import { cancelImport, commitImport } from "../actions";

const LV: Record<string, string> = { error: "Erreur", duplicate: "Doublon ignoré", warning: "Avertissement" }, ORDER: Record<string, number> = { error: 0, duplicate: 1, warning: 2 };
export default async function ImportReport(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; done?: string }> }
) {
  const sp = await props.searchParams;
  const params = await props.params;
  const user = await requireUser();
  const job = await db.importJob.findUnique({ where: { id: params.id } });
  if (!job || (job.createdById !== user.id && user.role !== "ADMIN")) notFound();
  const st = job.stats as unknown as { read: number; valid: number; errors: number; duplicates: number; warnings: number; unknown?: string[] };
  const issues = (job.issues as unknown as Issue[]).slice().sort((a, b) => ORDER[a.level] - ORDER[b.level] || a.line - b.line);
  const rows = job.rows as unknown as (StudentRow & PersonRow)[];
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/import" className="underline">← Import</Link></p>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Rapport d’import</h1>
      <p className="mb-3 text-sm text-slate-500">{job.filename} · {job.createdAt.toLocaleString("fr-FR")}</p>
      <Err msg={sp.error} />
      {job.status === "COMMITTED" && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-800">Import terminé : <b>{job.created}</b> enregistrement(s) créé(s){job.skipped ? `, ${job.skipped} ignoré(s) car devenus impossibles entre l’aperçu et la validation (doublon ou classe complète)` : ""}.</p>}
      {job.status === "CANCELLED" && <p className="mb-3 rounded bg-slate-100 p-3 text-sm">Import annulé : rien n’a été enregistré.</p>}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">{[["Lignes lues", st.read], ["Prêtes à importer", st.valid], ["En erreur", st.errors], ["Doublons ignorés", st.duplicates], ["Avec avertissement", st.warnings]].map(([l, v]) => <div key={String(l)} className="rounded-lg border bg-white p-3"><div className="text-xl font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
      {!!st.unknown?.length && <p className="mb-3 text-sm text-slate-600">Colonnes non reconnues, ignorées : {st.unknown.join(", ")}.</p>}
      {job.status === "PREVIEW" && (
        <div className="mb-5 flex flex-wrap items-start gap-3">
          {st.valid > 0 ? (<form action={commitImport}><input type="hidden" name="id" value={job.id} /><ConfirmButton message={`Importer ${st.valid} enregistrement(s) ? ${st.errors + st.duplicates} ligne(s) en erreur ou en doublon ne seront pas importées. L’opération est atomique : tout est enregistré ou rien.`} className="rounded bg-navy-700 px-4 py-2 text-white">Importer les {st.valid} lignes valides</ConfirmButton></form>) : <p className="rounded bg-amber-50 p-3 text-sm">Aucune ligne valide : corrigez le fichier et recommencez.</p>}
          <form action={cancelImport}><input type="hidden" name="id" value={job.id} /><button className="rounded border px-4 py-2">Annuler cet import</button></form>
          <a className="rounded border px-4 py-2" href={`/api/import/${job.id}/report`}>Télécharger le rapport (CSV)</a>
        </div>)}
      {job.status !== "PREVIEW" && <p className="mb-4"><a className="underline" href={`/api/import/${job.id}/report`}>Télécharger le rapport (CSV)</a></p>}
      <h2 className="mb-2 font-semibold">Problèmes détectés ({issues.length}{job.truncated ? "+" : ""})</h2>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Ligne</th><th>Niveau</th><th>Colonne</th><th>Message</th></tr></thead><tbody>
        {issues.slice(0, 200).map((i, k) => (<tr key={k} className="border-t"><td className="p-3">{i.line}</td><td className={i.level === "error" ? "font-medium text-red-700" : i.level === "duplicate" ? "text-amber-700" : "text-slate-600"}>{LV[i.level]}</td><td>{i.field ? FIELD_LABEL[i.field] ?? i.field : ""}</td><td>{i.message}</td></tr>))}
        {!issues.length && <tr><td colSpan={4} className="p-4 text-green-700">Aucun problème détecté.</td></tr>}</tbody></table></div>
      {issues.length > 200 && <p className="-mt-4 mb-6 text-sm text-slate-500">200 premières lignes affichées : le rapport CSV contient tout.</p>}
      {!!rows.length && (<><h2 className="mb-2 font-semibold">Aperçu des lignes valides ({Math.min(10, rows.length)} sur {rows.length})</h2>
        <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{rows.slice(0, 10).map((r) => (<tr key={r.line} className="border-t first:border-0"><td className="p-2">{r.line}</td><td>{r.lastName} {r.firstName}</td><td>{r.sex}</td><td>{job.type === "students" ? `${r.birthDate ? r.birthDate.split("-").reverse().join("/") : "—"} · ${r.guardianName} ${r.guardianPhone}` : r.function ?? r.qualification ?? ""}</td></tr>))}</tbody></table></div></>)}
    </>
  );
}
