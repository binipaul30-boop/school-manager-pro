import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/roles";
import UserForm from "@/components/UserForm";

export default async function Users() {
  await authorize("users", "read");
  const [users, teachers, students, guardians] = await Promise.all([
    db.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }], include: { teacher: true, student: true, guardian: true } }),
    db.teacher.findMany({ where: { user: null, status: "ACTIVE" }, orderBy: { lastName: "asc" }, take: 1000 }),
    db.student.findMany({ where: { user: null, deletedAt: null, enrollments: { some: { year: { current: true } } } }, orderBy: { lastName: "asc" }, take: 1000 }),
    db.guardian.findMany({ where: { user: null }, include: { students: { include: { student: true }, take: 2 } }, orderBy: { name: "asc" }, take: 1000 }),
  ]);
  const who = (u: (typeof users)[number]) => u.teacher ? `${u.teacher.lastName} ${u.teacher.firstName}` : u.student ? `${u.student.lastName} ${u.student.firstName}` : u.guardian ? `Parent : ${u.guardian.name}` : "—";
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Utilisateurs</h1>
      <p className="mb-4 text-sm text-slate-500">{users.length} compte(s). Un compte ne se supprime pas : il se désactive.</p>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Nom</th><th>E-mail</th><th>Rôle</th><th>Lié à</th><th>Dernière connexion</th><th>État</th></tr></thead><tbody>
        {users.map((u) => (<tr key={u.id} className="border-t"><td className="p-3"><Link className="text-navy-700 underline" href={`/utilisateurs/${u.id}`}>{u.name}</Link></td><td>{u.email}</td><td>{ROLE_LABEL[u.role]}</td><td>{who(u)}</td>
          <td>{u.lastLoginAt ? u.lastLoginAt.toLocaleString("fr-FR") : "Jamais"}</td><td>{!u.active ? "Désactivé" : u.mustChangePassword ? "Mot de passe à changer" : "Actif"}</td></tr>))}</tbody></table></div>
      <UserForm teachers={teachers.map((t) => ({ id: t.id, label: `${t.lastName} ${t.firstName} (${t.matricule})` }))}
        students={students.map((s) => ({ id: s.id, label: `${s.lastName} ${s.firstName} (${s.matricule})` }))}
        guardians={guardians.map((g) => ({ id: g.id, label: `${g.name} · ${g.phone}${g.students[0] ? " · parent de " + g.students[0].student.firstName + " " + g.students[0].student.lastName : ""}` }))} />
    </>
  );
}
