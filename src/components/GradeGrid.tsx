"use client";
import { useMemo, useState } from "react";
import { appreciation, parseScore, ranks, round2, stats, subjectAverage, type G, type Rules } from "@/lib/grades";
import { saveAppreciation, saveGrade } from "@/app/(app)/notes/actions";

type Ev = { id: string; title: string; coef: number; max: number; validated: boolean };
type Row = { enrollmentId: string; matricule: string; name: string };
const f2 = (n: number | null) => (n === null ? "—" : n.toFixed(2));

export default function GradeGrid({ evals, rows, initial, appreciations, classSubjectId, termId, rules, readOnly }: {
  evals: Ev[]; rows: Row[]; initial: Record<string, string>; appreciations: Record<string, string>; classSubjectId: string; termId: string; rules: Rules; readOnly: boolean;
}) {
  const [vals, setVals] = useState(initial);
  const [apps, setApps] = useState(appreciations);
  const [err, setErr] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  const key = (e: string, r: string) => `${e}|${r}`;

  const calc = useMemo(() => {
    const avg = new Map<string, number | null>();
    for (const r of rows) {
      const g = new Map<string, G>();
      for (const e of evals) { const p = parseScore(vals[key(e.id, r.enrollmentId)] ?? "", e.max); if (p.ok && (p.absent || p.score !== null)) g.set(e.id, { score: p.score, absent: p.absent }); }
      avg.set(r.enrollmentId, subjectAverage(evals.map((e) => ({ id: e.id, coef: e.coef, max: e.max })), g, rules));
    }
    return { avg, rank: ranks(rows.map((r) => ({ id: r.enrollmentId, value: avg.get(r.enrollmentId) ?? null })), rules.rank) };
  }, [vals, evals, rows, rules]);
  const all = rows.map((r) => calc.avg.get(r.enrollmentId) ?? null).filter((x): x is number => x !== null);
  const st = stats(all);

  async function commit(ev: Ev, r: Row, raw: string) {
    const k = key(ev.id, r.enrollmentId), p = parseScore(raw, ev.max);
    if (!p.ok) { setErr((s) => ({ ...s, [k]: p.error })); return; }
    setErr((s) => { const { [k]: _, ...rest } = s; return rest; });
    setStatus("saving");
    const res = await saveGrade(ev.id, r.enrollmentId, raw);
    if (res.ok) { setVals((v) => ({ ...v, [k]: res.raw })); setStatus("saved"); }
    else { setErr((s) => ({ ...s, [k]: res.error })); setStatus("error"); }
  }
  async function commitApp(r: Row, text: string) {
    const res = await saveAppreciation(classSubjectId, termId, r.enrollmentId, text);
    if (res.ok) { setApps((a) => ({ ...a, [r.enrollmentId]: res.raw })); setStatus("saved"); } else { setErr((s) => ({ ...s, ["a" + r.enrollmentId]: res.error })); setStatus("error"); }
  }
  const bins = [[0, 5], [5, 10], [10, 15], [15, 20.01]].map(([a, b]) => all.filter((x) => x >= a && x < b).length);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm" aria-live="polite">
        <span className="text-slate-500">Saisissez une note ou <b>A</b> pour absent. Chaque cellule est enregistrée en brouillon à la sortie du champ.</span>
        <span className={status === "error" ? "text-red-700" : "text-slate-500"}>{status === "saving" ? "Enregistrement…" : status === "saved" ? "Enregistré" : status === "error" ? "Erreur : voir les cellules en rouge" : ""}</span>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left"><tr>
            <th className="p-2">N°</th><th>Matricule</th><th className="sticky left-0 bg-slate-50">Nom et prénoms</th>
            {evals.map((e, i) => <th key={e.id} className="p-2 text-center">Note {i + 1}<div className="text-xs font-normal text-slate-500">{e.title}<br />coef {e.coef} · /{e.max}{e.validated ? " · validée" : ""}</div></th>)}
            <th className="p-2">Moyenne /20</th><th>Rang</th><th className="min-w-48">Appréciation</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.enrollmentId} className="border-t">
                <td className="p-2">{i + 1}</td><td>{r.matricule}</td><td className="sticky left-0 whitespace-nowrap bg-white pr-3">{r.name}</td>
                {evals.map((e) => { const k = key(e.id, r.enrollmentId); return (
                  <td key={e.id} className="p-1 text-center">
                    <input aria-label={`${r.name}, ${e.title}`} value={vals[k] ?? ""} disabled={readOnly || e.validated} inputMode="decimal"
                      onChange={(ev) => setVals((v) => ({ ...v, [k]: ev.target.value }))} onBlur={(ev) => commit(e, r, ev.target.value)}
                      className={`w-16 rounded border p-1 text-center disabled:bg-slate-100 ${err[k] ? "border-red-500 bg-red-50" : ""}`} title={err[k]} />
                    {err[k] && <div className="max-w-24 text-xs text-red-700">{err[k]}</div>}
                  </td>); })}
                <td className="p-2 font-semibold">{f2(calc.avg.get(r.enrollmentId) ?? null)}</td><td>{calc.rank.get(r.enrollmentId) ?? "—"}</td>
                <td className="p-1"><input aria-label={`Appréciation de ${r.name}`} value={apps[r.enrollmentId] ?? ""} disabled={readOnly} maxLength={200} placeholder={appreciation(calc.avg.get(r.enrollmentId) ?? null)}
                  onChange={(ev) => setApps((a) => ({ ...a, [r.enrollmentId]: ev.target.value }))} onBlur={(ev) => commitApp(r, ev.target.value)} className="w-full rounded border p-1 disabled:bg-slate-100" /></td>
              </tr>))}
            {!rows.length && <tr><td colSpan={evals.length + 6} className="p-4 text-slate-500">Aucun élève dans cette classe.</td></tr>}
          </tbody>
        </table>
      </div>
      {st && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
          {[["Moyenne de la classe", f2(round2(st.mean))], ["Meilleure moyenne", f2(st.max)], ["Plus faible", f2(st.min)], ["Ont la moyenne", st.pass], ["N'ont pas la moyenne", st.fail], ["Réussite", st.rate + " %"]].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg border bg-white p-3"><div className="text-lg font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>))}
          <div className="col-span-2 rounded-lg border bg-white p-3 text-xs sm:col-span-6">Répartition : 0–5 : <b>{bins[0]}</b> · 5–10 : <b>{bins[1]}</b> · 10–15 : <b>{bins[2]}</b> · 15–20 : <b>{bins[3]}</b></div>
        </div>)}
    </div>
  );
}
