import Err from "@/components/Err";
import { CONTRACT, WSTATUS, type Kind } from "@/lib/people";
import { savePerson } from "@/app/(app)/personnel/actions";

type P = { id?: string; lastName?: string; firstName?: string; sex?: string; phone?: string | null; email?: string | null; address?: string | null; qualification?: string | null; function?: string; contract?: string; status?: string; hiredOn?: Date | null; salary?: number };
const c = "mt-1 w-full rounded border p-2";
export default function PersonForm({ kind, p = {}, canSalary, error }: { kind: Kind; p?: P; canSalary: boolean; error?: string }) {
  return (
    <form action={savePerson} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2">
      <input type="hidden" name="kind" value={kind} />{p.id && <input type="hidden" name="id" value={p.id} />}
      <div className="sm:col-span-2"><Err msg={error} /></div>
      <label className="text-sm">Nom<input name="lastName" defaultValue={p.lastName} required className={c} /></label>
      <label className="text-sm">Prénoms<input name="firstName" defaultValue={p.firstName} required className={c} /></label>
      <label className="text-sm">Sexe<select name="sex" defaultValue={p.sex ?? ""} required className={c}><option value="" disabled>Choisir</option><option value="M">Masculin</option><option value="F">Féminin</option></select></label>
      <label className="text-sm">Téléphone<input name="phone" type="tel" defaultValue={p.phone ?? ""} className={c} /></label>
      <label className="text-sm">E-mail<input name="email" type="email" defaultValue={p.email ?? ""} className={c} /></label>
      {kind === "teacher" ? (<>
        <label className="text-sm">Adresse<input name="address" defaultValue={p.address ?? ""} className={c} /></label>
        <label className="text-sm sm:col-span-2">Qualification<input name="qualification" defaultValue={p.qualification ?? ""} className={c} /></label></>)
        : <label className="text-sm sm:col-span-2">Fonction<input name="function" defaultValue={p.function} placeholder="Censeur, secrétaire, comptable, surveillant…" required className={c} /></label>}
      <label className="text-sm">Contrat<select name="contract" defaultValue={p.contract ?? "CDI"} className={c}>{Object.entries(CONTRACT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="text-sm">Statut<select name="status" defaultValue={p.status ?? "ACTIVE"} className={c}>{Object.entries(WSTATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="text-sm">Date d’embauche<input name="hiredOn" type="date" defaultValue={p.hiredOn?.toISOString().slice(0, 10)} className={c} /></label>
      {canSalary && <label className="text-sm">Salaire mensuel (FCFA)<input name="salary" type="number" min="0" step="1" defaultValue={p.salary ?? 0} className={c} /></label>}
      <div className="sm:col-span-2"><button className="rounded bg-navy-700 px-4 py-2 text-white">{p.id ? "Enregistrer" : "Ajouter"}</button></div>
    </form>
  );
}
