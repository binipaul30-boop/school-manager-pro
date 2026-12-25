import { DAY_NAME } from "@/lib/timetable";
import { removeLesson } from "@/app/(app)/emploi-du-temps/actions";
import ConfirmButton from "./ConfirmButton";

export type GridSlot = { id: string; label: string; startTime: string; endTime: string; kind: string };
export type GridCell = { id: string; lines: string[] };
/** Grille hebdomadaire : jours en colonnes, créneaux en lignes ; les pauses occupent toute la ligne. */
export default function TimetableGrid({ slots, days, cells, editable, back }: { slots: GridSlot[]; days: number[]; cells: Record<string, GridCell[]>; editable?: boolean; back?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead className="bg-slate-50"><tr><th className="w-28 p-2 text-left">Horaire</th>{days.map((d) => <th key={d} className="p-2">{DAY_NAME[d]}</th>)}</tr></thead>
        <tbody>
          {slots.map((s) => s.kind === "BREAK"
            ? <tr key={s.id} className="bg-slate-100 text-xs text-slate-500"><td className="p-1.5">{s.startTime}–{s.endTime}</td><td colSpan={days.length} className="p-1.5 text-center">{s.label}</td></tr>
            : (<tr key={s.id} className="border-t align-top"><td className="p-2 text-xs"><b>{s.label}</b><div className="text-slate-500">{s.startTime}–{s.endTime}</div></td>
              {days.map((d) => (<td key={d} className="border-l p-1.5">{(cells[`${d}|${s.id}`] ?? []).map((c) => (
                <div key={c.id} className="mb-1 rounded border border-sky-400 bg-sky-100 p-1.5 print:border-slate-400 print:bg-white">
                  <div className="font-medium">{c.lines[0]}</div>{c.lines.slice(1).filter(Boolean).map((l, i) => <div key={i} className="text-xs text-slate-600">{l}</div>)}
                  {editable && (<form action={removeLesson} className="mt-1 print:hidden"><input type="hidden" name="id" value={c.id} />{back && <input type="hidden" name="back" value={back} />}<ConfirmButton message="Retirer cette séance ?" className="text-xs text-red-700 underline">Retirer</ConfirmButton></form>)}
                </div>))}</td>))}</tr>))}
          {!slots.length && <tr><td colSpan={days.length + 1} className="p-4 text-slate-500">Aucun créneau défini : voir « Créneaux et jours ».</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
