"use server";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { parse, run } from "@/lib/flash";
import { staffSchema, teacherSchema } from "@/lib/validation";
import { nextSeq } from "@/lib/sequence";
import { BASE, PREFIX, RES, type Kind } from "@/lib/people";

/** Création ou modification d'un enseignant ou d'un membre du personnel (même logique, deux tables). */
export async function savePerson(fd: FormData) {
  const kind = (fd.get("kind") === "staff" ? "staff" : "teacher") as Kind;
  const id = String(fd.get("id") ?? "");
  const u = await authorize(RES[kind], id ? "update" : "create");
  const to = id ? `${BASE[kind]}/${id}` : BASE[kind];
  await run(to, async () => {
    const data: Record<string, unknown> = kind === "staff" ? parse(staffSchema, fd) : parse(teacherSchema, fd);
    // Le salaire n'est modifiable que par l'administrateur et le chef d'établissement.
    if (!(u.role === "ADMIN" || u.role === "DIRECTOR")) delete data.salary;
    if (id) {
      const before = kind === "staff" ? await db.staff.findUniqueOrThrow({ where: { id } }) : await db.teacher.findUniqueOrThrow({ where: { id } });
      if (kind === "staff") await db.staff.update({ where: { id }, data: data as never }); else await db.teacher.update({ where: { id }, data: data as never });
      await audit({ userId: u.id, action: "UPDATE", entity: kind, entityId: id, before: { status: before.status, contract: before.contract }, after: { status: String(data.status), contract: String(data.contract) } });
      return to;
    }
    const created = await db.$transaction(async (tx) => {
      const n = await nextSeq(tx, "matricule:" + kind), matricule = PREFIX[kind] + String(n).padStart(4, "0");
      return kind === "staff" ? tx.staff.create({ data: { ...data, matricule } as never }) : tx.teacher.create({ data: { ...data, matricule } as never });
    });
    await audit({ userId: u.id, action: "CREATE", entity: kind, entityId: created.id, after: { matricule: created.matricule } });
    return `${BASE[kind]}/${created.id}`;
  });
}
