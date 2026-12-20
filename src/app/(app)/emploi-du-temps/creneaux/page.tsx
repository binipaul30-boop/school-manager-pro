import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { getDays, minutes } from "@/lib/scheduleData";
import { DAY_NAME } from "@/lib/timetable";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";
import ConfirmButton from "@/components/ConfirmButton";
import { addSlot, createDefaultSlots, deleteSlot, saveDays } from "../actions";

const c = "mt-1 w-full rounded border p-2 text-sm";
export default async function Slots(props: { searchParams: Promise<{ error?: string }> }) {
  const sp = await props.searchParams;
  await authorize("schedule", "update");
  const [slots, days] = await Promise.all([db.timeSlot.findMany({ orderBy: { position: "asc" } }), getDays()]);
  const used = new Map((await db.lesson.groupBy({ by: ["slotId"], _count: true })).map((g) => [g.slotId, g._count]));
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/emploi-du-temps" className="underline">← Emploi du temps</Link></p>
      <h1 className="mb-3 text-2xl font-bold text-navy-800">Créneaux et jours de cours</h1><Err msg={sp.error} />
      <p className="mb-3 max-w-3xl rounded bg-slate-100 p-3 text-sm">Le volume horaire d’une matière se compte en <b>créneaux de cours</b> : une « heure » de la fiche de la classe correspond à un créneau, quelle que soit sa durée exacte.</p>
      <h2 className="mb-2 font-semibold">Créneaux de la journée</h2>
      <div className="mb-4 max-w-3xl overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">N°</th><th>Libellé</th><th>Horaire</th><th>Durée</th><th>Type</th><th>Séances</th><th></th></tr></thead><tbody>
        {slots.map((s) => (<tr key={s.id} className="border-t"><td className="p-3">{s.position}</td><td>{s.label}</td><td>{s.startTime}–{s.endTime}</td><td>{minutes(s.endTime) - minutes(s.startTime)} min</td><td>{s.kind === "COURSE" ? "Cours" : "Pause"}</td><td>{used.get(s.id) ?? 0}</td>
          <td className="p-2"><form action={deleteSlot}><input type="hidden" name="id" value={s.id} /><ConfirmButton message="Supprimer ce créneau ?" className="text-red-700 underline">Supprimer</ConfirmButton></form></td></tr>))}
        {!slots.length && <tr><td colSpan={7} className="p-4 text-slate-500">Aucun créneau.</td></tr>}</tbody></table></div>
      {!slots.length && <form action={createDefaultSlots} className="mb-4"><button className="rounded border px-4 py-2 text-sm">Créer les créneaux par défaut (7 heures de cours de 55 min, récréation et pause déjeuner)</button></form>}
      <form action={addSlot} className="mb-6 grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-5"><h3 className="font-semibold sm:col-span-5">Ajouter un créneau</h3>
        <label className="text-sm sm:col-span-2">Libellé<input name="label" required className={c} /></label><label className="text-sm">Début<input name="startTime" type="time" required className={c} /></label><label className="text-sm">Fin<input name="endTime" type="time" required className={c} /></label>
        <label className="text-sm">Type<select name="kind" className={c}><option value="COURSE">Cours</option><option value="BREAK">Pause</option></select></label>
        <div className="sm:col-span-5"><SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Ajouter</SubmitOnce></div></form>
      <h2 className="mb-2 font-semibold">Jours de cours</h2>
      <form action={saveDays} className="max-w-3xl rounded-lg border bg-white p-4"><div className="flex flex-wrap gap-4 text-sm">{[1, 2, 3, 4, 5, 6, 7].map((d) => <label key={d} className="flex items-center gap-1"><input type="checkbox" name="days" value={d} defaultChecked={days.includes(d)} /> {DAY_NAME[d]}</label>)}</div>
        <div className="mt-3"><SubmitOnce className="rounded border px-4 py-2 text-sm">Enregistrer les jours</SubmitOnce></div></form>
    </>
  );
}
