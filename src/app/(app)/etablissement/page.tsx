import { z } from "zod";
import { authorize, audit, requireSession } from "@/lib/auth";
import { platformDb } from "@/lib/platformDb";
import { currentSchoolId, withSchool } from "@/lib/tenant";
import { db } from "@/lib/db";
import { saveLogo } from "@/lib/logo";
import { run, parse } from "@/lib/flash";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide");
const schema = z.object({ name: z.string().trim().min(2, "Nom trop court").max(100), address: z.string().max(200), phone: z.string().max(40), email: z.union([z.literal(""), z.string().email("E-mail invalide")]), primaryColor: color, secondaryColor: color });

async function save(fd: FormData) {
  "use server";
  const u = await authorize("settings", "update");
  await run("/etablissement", async () => {
    const id = await currentSchoolId(); // l'identifiant vient de la session, jamais du formulaire
    const v = parse(schema, fd), logo = fd.get("logo");
    const logoPath = logo instanceof File && logo.size ? await saveLogo(id, logo) : undefined;
    await platformDb.school.update({ where: { id }, data: { ...v, logoPath } });
    await withSchool(id, async () => { await db.setting.upsert({ where: { schoolId_key: { schoolId: id, key: "school.name" } }, create: { key: "school.name", value: v.name }, update: { value: v.name } }); });
    await audit({ userId: u.id, action: "UPDATE", entity: "School", entityId: id });
    return "/etablissement";
  });
}

export default async function Page(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  await authorize("settings", "read");
  const s = (await requireSession()).school!, c = "mt-1 w-full rounded border p-2";
  return (
    <form action={save} className="max-w-lg space-y-3">
      <h1 className="text-2xl font-bold">Mon établissement</h1>
      <p className="text-sm text-slate-600">Code : {s.code}</p>
      <Err msg={searchParams.error} />
      {([["name", "Nom"], ["address", "Adresse"], ["phone", "Téléphone"], ["email", "E-mail"]] as const).map(([k, l]) => (
        <label key={k} className="block text-sm">{l}<input name={k} defaultValue={s[k] ?? ""} className={c} /></label>
      ))}
      <label className="block text-sm">Couleur principale<input type="color" name="primaryColor" defaultValue={s.primaryColor} className="ml-2 align-middle" /></label>
      <label className="block text-sm">Couleur secondaire<input type="color" name="secondaryColor" defaultValue={s.secondaryColor} className="ml-2 align-middle" /></label>
      <label className="block text-sm">Logo (PNG ou JPG, 1 Mo)<input type="file" name="logo" accept="image/png,image/jpeg" className={c} /></label>
      <SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</SubmitOnce>
    </form>
  );
}
