"use server";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { yearSchema } from "@/lib/validation";

/** Crée l'année, ses 3 trimestres et, au choix, copie classes et barème d'une année précédente. */
export async function createYear(fd: FormData) {
  const u = await authorize("settings", "create");
  await run("/annees", async () => {
    const v = parse(yearSchema, fd);
    const y = await db.$transaction(async (tx) => {
      const y = await tx.academicYear.create({ data: { label: v.label, startsOn: v.startsOn, endsOn: v.endsOn } });
      await tx.term.createMany({ data: [1, 2, 3].map((number) => ({ yearId: y.id, number })) });
      if (v.copyFrom) {
        const [rooms, fees] = await Promise.all([tx.classroom.findMany({ where: { yearId: v.copyFrom } }), tx.feeItem.findMany({ where: { yearId: v.copyFrom } })]);
        await tx.classroom.createMany({ data: rooms.map((c) => ({ yearId: y.id, levelId: c.levelId, name: c.name, series: c.series, capacity: c.capacity, roomId: c.roomId })) });
        await tx.feeItem.createMany({ data: fees.map((f) => ({ yearId: y.id, kind: f.kind, label: f.label, amount: f.amount, levelCode: f.levelCode })) });
      }
      return y;
    });
    await audit({ userId: u.id, action: "CREATE", entity: "AcademicYear", entityId: y.id, after: { label: v.label, copyFrom: v.copyFrom ?? null } });
    return "/annees";
  });
}

export async function setCurrentYear(fd: FormData) {
  const u = await authorize("settings", "update");
  const id = String(fd.get("id"));
  await run("/annees", async () => {
    const y = await db.academicYear.findUniqueOrThrow({ where: { id } });
        await db.$transaction([db.academicYear.updateMany({ where: { current: true }, data: { current: false } }), db.academicYear.update({ where: { id }, data: { current: true, archived: false } })]);
    await audit({ userId: u.id, action: "SET_CURRENT_YEAR", entity: "AcademicYear", entityId: id });
    return "/annees";
  });
}

export async function archiveYear(fd: FormData) {
  const u = await authorize("settings", "update");
  const id = String(fd.get("id"));
  await run("/annees", async () => {
    const y = await db.academicYear.findUniqueOrThrow({ where: { id } });
    if (y.current) throw new UserError("L'année courante ne peut pas être archivée : choisissez d'abord une autre année courante.");
    await db.academicYear.update({ where: { id }, data: { archived: true } });
    await audit({ userId: u.id, action: "ARCHIVE_YEAR", entity: "AcademicYear", entityId: id });
    return "/annees";
  });
}
