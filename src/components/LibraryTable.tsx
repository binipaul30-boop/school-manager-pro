"use client";
import { useState } from "react";

export type LibRow = { id: string; examId: string; title: string; classroom: string; subject: string; kind: string; date: string; status: string; name: string; ext: string; size: string; year: string };
export default function LibraryTable({ rows, canExport }: { rows: LibRow[]; canExport: boolean }) {
  const [sel, setSel] = useState<string[]>([]);
  const go = (path: string) => { if (!sel.length) { alert("Cochez au moins un document."); return; } window.location.href = `${path}?ids=${sel.join(",")}`; };
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <>
      {canExport && (<div className="mb-3 flex flex-wrap gap-2 text-sm"><button className="rounded border px-3 py-2" onClick={() => go("/api/exams/zip")}>Télécharger la sélection (ZIP)</button>
        <button className="rounded border px-3 py-2" onClick={() => go("/api/exams/merge")}>Fusionner en un seul PDF</button><span className="self-center text-slate-500">{sel.length} sélectionné(s)</span></div>)}
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3"><input type="checkbox" aria-label="Tout sélectionner" checked={!!rows.length && sel.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} /></th><th>Sujet</th><th>Classe</th><th>Matière</th><th>Année</th><th>Date</th><th>Fichier</th><th>Statut</th><th></th></tr></thead><tbody>
        {rows.map((r) => (<tr key={r.id} className="border-t"><td className="p-3"><input type="checkbox" aria-label={`Sélectionner ${r.name}`} checked={sel.includes(r.id)} onChange={() => toggle(r.id)} /></td>
          <td><a className="underline" href={`/examens/${r.examId}`}>{r.title}</a><div className="text-xs text-slate-500">{r.kind}</div></td><td>{r.classroom}</td><td>{r.subject}</td><td>{r.year}</td><td>{r.date}</td><td>{r.name} <span className="text-xs text-slate-500">({r.size})</span></td><td>{r.status}</td>
          <td className="space-x-2 whitespace-nowrap p-2"><a className="underline" target="_blank" rel="noopener" href={`/api/exams/documents/${r.id}`}>Ouvrir</a><a className="underline" href={`/api/exams/documents/${r.id}?dl=1`}>Télécharger</a>
            {canExport && ["jpg", "jpeg", "png"].includes(r.ext) && <a className="underline" href={`/api/exams/merge?ids=${r.id}`}>En PDF</a>}</td></tr>))}
        {!rows.length && <tr><td colSpan={9} className="p-4 text-slate-500">Aucun sujet ne correspond.</td></tr>}</tbody></table></div>
    </>
  );
}
