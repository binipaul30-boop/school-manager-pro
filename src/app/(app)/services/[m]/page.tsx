import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { allowed, audit, authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { MODULES, ROOM_TYPES, type Field } from "@/lib/services";
import { run } from "@/lib/flash";
import { UserError } from "@/lib/errors";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";

const get = (key: string) => (Object.hasOwn(MODULES, key) ? MODULES[key] : notFound());

function read(fields: Field[], fd: FormData) {
  const v = Object.fromEntries(fields.map((f) => [f.name, String(fd.get(f.name) ?? "").trim().slice(0, 200)]));
  if (fields.some((f) => !f.optional && !v[f.name])) throw new UserError("Tous les champs obligatoires doivent être remplis.");
  return v;
}
/** id nul = création ; sinon modification. */
async function save(key: string, id: string | null, fd: FormData) {
  "use server";
  const m = get(key), u = await authorize(m.res, id ? "update" : "create"), to = `/services/${key}`;
  await run(id ? `${to}?edit=${id}` : to, async () => {
    const v = read(m.fields.filter((f) => !id || !f.createOnly), fd);
    if (v.amount) await authorize("finance", "create"); // facturer exige le droit (et le module) finances
    const entityId = id ?? (await m.create(v)).id;
    if (id) await m.update(id, v);
    await audit({ userId: u.id, action: id ? "UPDATE" : "CREATE", entity: key, entityId, after: v });
    return to;
  });
}
async function close(key: string, id: string) {
  "use server";
  const m = get(key), u = await authorize(m.res, "update");
  await m.close!.run(id);
  await audit({ userId: u.id, action: "CLOSE", entity: key, entityId: id });
  revalidatePath(`/services/${key}`);
}

async function options(f: Field): Promise<[string, string][]> {
  if (f.type === "roomType") return Object.entries(ROOM_TYPES);
  if (f.type === "book") return (await db.book.findMany({ orderBy: { title: "asc" } })).map((b) => [b.id, b.title]);
  return (await db.student.findMany({ where: { deletedAt: null }, orderBy: { lastName: "asc" } })).map((s) => [s.id, `${s.lastName} ${s.firstName} (${s.matricule})`]);
}

export default async function Page(
  props: { params: Promise<{ m: string }>; searchParams: Promise<{ error?: string; edit?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const m = get(params.m), u = await authorize(m.res, "read");
  const [rows, canAdd, canEdit, canBill] = await Promise.all([m.list(), allowed(u, m.res, "create"), allowed(u, m.res, "update"), allowed(u, "finance", "create")]);
  const editing = canEdit && searchParams.edit && rows.some((r) => r.id === searchParams.edit) ? searchParams.edit : null;
  const current: Record<string, string> = editing ? await m.values(editing) : {};
  const shown = m.fields.filter((f) => (editing ? !f.createOnly : canAdd) && (f.name !== "amount" || canBill));
  const fields = await Promise.all(shown.map(async (f) => ({ ...f, options: ["student", "book", "roomType"].includes(f.type ?? "") ? await options(f) : null })));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-navy-800">{m.title}</h1>
      <Err msg={searchParams.error} />
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm">
        <thead><tr className="text-left">{m.heads.map((h) => <th key={h} className="p-3">{h}</th>)}<th /></tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.id} className="border-t">{r.cells.map((c, i) => <td key={i} className="p-3">{c}</td>)}
            <td className="space-x-3 whitespace-nowrap p-3">
              {canEdit && <a className="underline" href={`/services/${params.m}?edit=${r.id}`}>{params.m === "prets" ? "Prolonger" : "Modifier"}</a>}
              {canEdit && r.closable && m.close && <form className="inline" action={close.bind(null, params.m, r.id)}><button className="underline">{m.close.label}</button></form>}</td></tr>)}
          {!rows.length && <tr><td className="p-3 text-slate-500" colSpan={m.heads.length + 1}>Aucun enregistrement.</td></tr>}
        </tbody>
      </table></div>
      {fields.length > 0 && <form key={editing ?? "new"} action={save.bind(null, params.m, editing)} className="grid max-w-lg gap-2">
        <h2 className="font-semibold">{editing ? "Modifier" : "Ajouter"}</h2>
        {fields.map((f) => <label key={f.name} className="text-sm">{f.label}
          {f.options ? <select name={f.name} required defaultValue={current[f.name]} className="mt-1 w-full rounded border p-2">{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            : <input name={f.name} required={!f.optional} defaultValue={current[f.name]} type={f.type ?? "text"} className="mt-1 w-full rounded border p-2" />}
        </label>)}
        <SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</SubmitOnce>
        {editing && <a className="text-center underline" href={`/services/${params.m}`}>Annuler</a>}
      </form>}
    </div>
  );
}
