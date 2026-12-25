import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadGenerationInput } from "@/lib/scheduleData";
import Err from "@/components/Err";
import ConfirmButton from "@/components/ConfirmButton";
import { applyGeneration } from "../actions";

export default async function Generate(
  props: { searchParams: Promise<{ scope?: string; error?: string; ok?: string }> }
) {
  const sp = await props.searchParams;
  await authorize("schedule", "create");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const rooms = await db.classroom.findMany({ where: { yearId: year.id }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] }), scope = sp.scope && rooms.some((r) => r.id === sp.scope) ? sp.scope : "all";
  const g = await loadGenerationInput(scope), name = new Map(g.css.map((c) => [c.id, c]));
  const perClass = new Map<string, number>();for (const p of g.gen.placements) perClass.set(p.classroomId, (perClass.get(p.classroomId) ?? 0) + 1);
  const missing = g.gen.unplaced.reduce((a, u) => a + u.missing, 0);
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/emploi-du-temps" className="underline">← Emploi du temps</Link></p>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Générer l’emploi du temps</h1>
      <p className="mb-3 max-w-3xl text-sm text-slate-500">La génération <b>complète</b> l’existant : elle place les heures manquantes sans jamais déplacer ni supprimer une séance déjà saisie. Elle respecte les classes, les enseignants, les salles disponibles, les pauses et les volumes horaires, répartit les cours sur la semaine et évite deux séances de la même matière le même jour. Ce qui ne peut pas être placé est signalé, jamais forcé.</p>
      <Err msg={sp.error} />{sp.ok && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-800">{sp.ok} séance(s) créée(s). Vérifiez le résultat dans « Contrôles ».</p>}
      <form className="mb-4 flex gap-2 text-sm"><select name="scope" defaultValue={scope} className="rounded border p-2"><option value="all">Toutes les classes</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><button className="rounded border px-3">Simuler</button></form>
      {g.noSlots ? <p className="rounded bg-amber-50 p-4 text-sm">Définissez d’abord les créneaux de cours (<Link className="underline" href="/emploi-du-temps/creneaux">Créneaux et jours</Link>).</p> : (<>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Séances à créer", g.gen.placements.length], ["Heures impossibles à placer", missing], ["Séances sans salle", g.gen.withoutRoom], ["Matières concernées", new Set(g.gen.placements.map((p) => p.classSubjectId)).size]].map(([l, v]) => <div key={String(l)} className="rounded-lg border bg-white p-3"><div className="text-xl font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
        {!!g.gen.unplaced.length && (<><h2 className="mb-1 font-semibold text-red-700">À traiter à la main</h2><div className="mb-4 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{g.gen.unplaced.map((u) => { const c = name.get(u.classSubjectId)!; return (<tr key={u.classSubjectId} className="border-t first:border-0"><td className="p-2">{c.classroom.name} · {c.subject.name}</td><td>{c.teacher ? `${c.teacher.lastName}` : "sans enseignant"}</td><td className="text-red-700">{u.missing} h sans créneau libre commun</td></tr>); })}</tbody></table></div><p className="-mt-2 mb-4 text-xs text-slate-500">Cause fréquente : un enseignant a plus d’heures que de créneaux libres, ou trop peu de créneaux pour le volume demandé.</p></>)}
        {g.gen.placements.length > 0 && (<><h2 className="mb-1 font-semibold">Répartition par classe</h2><div className="mb-4 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{rooms.filter((r) => perClass.has(r.id)).map((r) => (<tr key={r.id} className="border-t first:border-0"><td className="p-2">{r.name}</td><td>{perClass.get(r.id)} séance(s) à créer</td></tr>))}</tbody></table></div>
          <form action={applyGeneration}><input type="hidden" name="scope" value={scope} /><ConfirmButton message={`Créer ${g.gen.placements.length} séance(s) ? Les séances existantes ne sont pas modifiées. Vous pourrez ensuite ajuster à la main.`} className="rounded bg-navy-700 px-4 py-2 text-white">Appliquer : créer {g.gen.placements.length} séance(s)</ConfirmButton></form></>)}
        {!g.gen.placements.length && !g.gen.unplaced.length && <p className="rounded bg-green-50 p-3 text-sm text-green-800">Rien à placer : toutes les matières ont déjà leur volume horaire.</p>}
      </>)}
    </>
  );
}
