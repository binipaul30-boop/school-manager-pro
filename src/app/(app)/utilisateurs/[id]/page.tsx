import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/roles";
import Err from "@/components/Err";
import ResetPassword from "@/components/ResetPassword";
import { toggleActive, updateUser } from "../actions";

const c = "mt-1 w-full rounded border p-2";
export default async function UserEdit(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const me = await authorize("users", "update");
  const u = await db.user.findUnique({ where: { id: params.id }, include: { teacher: true, student: true, guardian: { include: { students: { include: { student: true }, take: 1 } } } } });
  if (!u) notFound();
  const [teachers, students, guardians] = await Promise.all([
    db.teacher.findMany({ where: { OR: [{ user: null }, { id: u.teacherId ?? "" }] }, orderBy: { lastName: "asc" }, take: 1000 }),
    db.student.findMany({ where: { deletedAt: null, OR: [{ user: null }, { id: u.studentId ?? "" }] }, orderBy: { lastName: "asc" }, take: 1000 }),
    db.guardian.findMany({ where: { OR: [{ user: null }, { id: u.guardianId ?? "" }] }, orderBy: { name: "asc" }, take: 1000 }),
  ]);
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">{u.name}</h1>
      <p className="mb-4 text-sm text-slate-500">{u.active ? "Compte actif" : "Compte désactivé"} · dernière connexion : {u.lastLoginAt ? u.lastLoginAt.toLocaleString("fr-FR") : "jamais"}</p>
      <Err msg={searchParams.error} />
      <form action={updateUser} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2"><input type="hidden" name="id" value={u.id} />
        <label className="text-sm">Nom complet<input name="name" defaultValue={u.name} required className={c} /></label>
        <label className="text-sm">Adresse e-mail<input name="email" type="email" defaultValue={u.email} required className={c} /></label>
        <label className="text-sm sm:col-span-2">Rôle<select name="role" defaultValue={u.role} disabled={u.id === me.id} className={c}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{u.id === me.id && <input type="hidden" name="role" value={u.role} />}</label>
        <label className="text-sm">Enseignant lié (rôle Enseignant)<select name="teacherId" defaultValue={u.teacherId ?? ""} className={c}><option value="">—</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select></label>
        <label className="text-sm">Élève lié (rôle Élève)<select name="studentId" defaultValue={u.studentId ?? ""} className={c}><option value="">—</option>{students.map((s) => <option key={s.id} value={s.id}>{s.lastName} {s.firstName}</option>)}</select></label>
        <label className="text-sm sm:col-span-2">Parent lié (rôle Parent d’élève)<select name="guardianId" defaultValue={u.guardianId ?? ""} className={c}><option value="">—</option>{guardians.map((g) => <option key={g.id} value={g.id}>{g.name} · {g.phone}</option>)}</select></label>
        <div className="sm:col-span-2"><button className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</button></div></form>
      <div className="mt-5 flex max-w-3xl flex-wrap items-start gap-4">
        {u.id !== me.id && <ResetPassword id={u.id} />}
        {u.id !== me.id && (<form action={toggleActive}><input type="hidden" name="id" value={u.id} /><button className={`rounded border px-3 py-2 text-sm ${u.active ? "border-red-300 text-red-700" : ""}`}>{u.active ? "Désactiver le compte" : "Réactiver le compte"}</button></form>)}
      </div>
    </>
  );
}
