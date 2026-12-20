"use server";
import { currentSchoolId } from "@/lib/tenant";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { canPlace, describeRefusals, type L, type LessonInfo } from "@/lib/timetable";
import { getDays, loadGenerationInput, minutes } from "@/lib/scheduleData";

const emp = (v: unknown) => (v === "" ? undefined : v);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const year = async (tx: Prisma.TransactionClient | typeof db = db) => (await tx.academicYear.findFirst({ where: { current: true } })) ?? (() => { throw new UserError("Aucune année scolaire courante."); })();
const dup = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Ajoute une séance après avoir vérifié classe, enseignant, salle, jour, pause et volume. Tous les refus sont expliqués. */
export async function addLesson(fd: FormData) {
  const u = await authorize("schedule", "create");
  const classroomId = String(fd.get("classroomId")), back = `/emploi-du-temps/edition?classroom=${classroomId}`;
  await run(back, async () => {
    const v = parse(z.object({ classSubjectId: z.string().min(1, "Choisissez la matière"), day: z.coerce.number({ message: "Jour invalide" }).int().min(1).max(7), slotId: z.string().min(1, "Choisissez le créneau"), roomId: z.preprocess(emp, z.string().optional()) }), fd);
    const created = await db.$transaction(async (tx) => {
      const y = await year(tx);
      const cs = await tx.classSubject.findUnique({ where: { id: v.classSubjectId }, include: { classroom: true, teacher: true } });
      if (!cs || cs.classroomId !== classroomId || cs.classroom.yearId !== y.id) throw new UserError("Cette matière n'appartient pas à cette classe.");
      const [slot, days, room] = await Promise.all([tx.timeSlot.findUnique({ where: { id: v.slotId } }), getDays(tx), v.roomId ? tx.room.findUnique({ where: { id: v.roomId } }) : null]);
      if (!slot) throw new UserError("Créneau introuvable.");
      if (v.roomId && !room) throw new UserError("Salle introuvable.");
      const l: L = { classroomId, teacherId: cs.teacherId, roomId: v.roomId ?? null, classSubjectId: cs.id, day: v.day, slotId: v.slotId };
      const existing = await tx.lesson.findMany({ where: { yearId: y.id, OR: [{ day: v.day, slotId: v.slotId, OR: [{ classroomId }, ...(cs.teacherId ? [{ teacherId: cs.teacherId }] : []), ...(v.roomId ? [{ roomId: v.roomId }] : [])] }, { classSubjectId: cs.id }] } });
      const reasons = canPlace(l, existing, { cs: { id: cs.id, classroomId, teacherId: cs.teacherId, weeklyHours: cs.weeklyHours }, slotKind: slot.kind, dayAllowed: days.includes(v.day), roomStatus: room?.status });
      if (reasons.length) {
        const ids = reasons.flatMap((r) => (r.with?.id ? [r.with.id] : [])), det = await tx.lesson.findMany({ where: { id: { in: ids } }, include: { classSubject: { include: { subject: true, classroom: true, teacher: true } }, } });
        const info = new Map<string, LessonInfo>(det.map((d) => [d.id, { className: d.classSubject.classroom.name, subject: d.classSubject.subject.name, teacher: d.classSubject.teacher ? d.classSubject.teacher.lastName : null, room: null }]));
        throw new UserError(describeRefusals(reasons, info, { className: cs.classroom.name, teacher: cs.teacher ? `${cs.teacher.lastName} ${cs.teacher.firstName}` : null, room: room?.code }).join(" "));
      }
      try { return await tx.lesson.create({ data: { yearId: y.id, classSubjectId: cs.id, classroomId, teacherId: cs.teacherId, roomId: v.roomId ?? null, day: v.day, slotId: v.slotId, createdById: u.id } }); }
      catch (e) { if (dup(e)) throw new UserError("Un autre utilisateur vient de réserver ce créneau : réessayez."); throw e; }
    });
    await audit({ userId: u.id, action: "LESSON_ADD", entity: "Lesson", entityId: created.id, after: { day: v.day, slotId: v.slotId, classroomId } });
    return back;
  });
}

export async function removeLesson(fd: FormData) {
  const u = await authorize("schedule", "delete");
  const id = String(fd.get("id")), l = await db.lesson.findUniqueOrThrow({ where: { id } }), back = String(fd.get("back") || `/emploi-du-temps/edition?classroom=${l.classroomId}`);
  await run(back, async () => { await db.lesson.delete({ where: { id } }); await audit({ userId: u.id, action: "LESSON_REMOVE", entity: "Lesson", entityId: id, before: { day: l.day, slotId: l.slotId, classroomId: l.classroomId } }); return back; });
}

export async function clearClass(fd: FormData) {
  const u = await authorize("schedule", "delete");
  const classroomId = String(fd.get("classroomId")), back = `/emploi-du-temps/edition?classroom=${classroomId}`;
  await run(back, async () => { const y = await year(); const r = await db.lesson.deleteMany({ where: { yearId: y.id, classroomId } }); await audit({ userId: u.id, action: "LESSON_CLEAR", entity: "Classroom", entityId: classroomId, after: { removed: r.count } }); return back; });
}

export async function saveDays(fd: FormData) {
  const u = await authorize("schedule", "update");
  await run("/emploi-du-temps/creneaux", async () => {
    const days = fd.getAll("days").map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);
    if (!days.length) throw new UserError("Choisissez au moins un jour de cours.");
    const y = await year(), used = await db.lesson.groupBy({ by: ["day"], where: { yearId: y.id, day: { notIn: days } }, _count: true });
    if (used.length) throw new UserError(`Des séances existent le ${used.map((x) => ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][x.day]).join(", ")} : supprimez-les ou déplacez-les avant de retirer ce jour.`);
    const value = [...new Set(days)].sort().join(",");
    await db.setting.upsert({ where: { schoolId_key: { schoolId: await currentSchoolId(), key: "schedule.days" } }, create: { key: "schedule.days", value }, update: { value } });
    await audit({ userId: u.id, action: "SCHEDULE_DAYS", entity: "Setting", after: { days: value } });
    return "/emploi-du-temps/creneaux";
  });
}

/** Les créneaux sont toujours numérotés dans l'ordre horaire : la numérotation est recalculée à chaque ajout ou suppression. */
async function renumber(tx: Prisma.TransactionClient) {
  const all = await tx.timeSlot.findMany({ orderBy: { startTime: "asc" } });
  for (const [i, s] of all.entries()) await tx.timeSlot.update({ where: { id: s.id }, data: { position: -(i + 1) } });
  for (const [i, s] of all.entries()) await tx.timeSlot.update({ where: { id: s.id }, data: { position: i + 1 } });
}
export async function addSlot(fd: FormData) {
  const u = await authorize("schedule", "update");
  await run("/emploi-du-temps/creneaux", async () => {
    const v = parse(z.object({ label: z.string().trim().min(1, "Libellé obligatoire").max(40), startTime: z.string().regex(TIME, "Heure de début invalide"), endTime: z.string().regex(TIME, "Heure de fin invalide"), kind: z.enum(["COURSE", "BREAK"], { message: "Type invalide" }) }), fd);
    if (minutes(v.endTime) <= minutes(v.startTime)) throw new UserError("L'heure de fin doit suivre l'heure de début.");
    await db.$transaction(async (tx) => {
      const all = await tx.timeSlot.findMany();
      if (all.some((s) => minutes(s.startTime) < minutes(v.endTime) && minutes(v.startTime) < minutes(s.endTime))) throw new UserError("Ce créneau chevauche un créneau existant.");
      await tx.timeSlot.create({ data: { ...v, position: 1000 + all.length } }); await renumber(tx);
    });
    await audit({ userId: u.id, action: "SLOT_ADD", entity: "TimeSlot", after: v });
    return "/emploi-du-temps/creneaux";
  });
}
export async function deleteSlot(fd: FormData) {
  const u = await authorize("schedule", "update");
  const id = String(fd.get("id"));
  await run("/emploi-du-temps/creneaux", async () => {
    if (await db.lesson.count({ where: { slotId: id } })) throw new UserError("Des séances utilisent ce créneau : supprimez-les d'abord.");
    await db.$transaction(async (tx) => { await tx.timeSlot.delete({ where: { id } }); await renumber(tx); });
    await audit({ userId: u.id, action: "SLOT_DELETE", entity: "TimeSlot", entityId: id });
    return "/emploi-du-temps/creneaux";
  });
}
const DEFAULT_SLOTS = [["1re heure", "07:30", "08:25", "COURSE"], ["2e heure", "08:25", "09:20", "COURSE"], ["3e heure", "09:20", "10:15", "COURSE"], ["Récréation", "10:15", "10:30", "BREAK"], ["4e heure", "10:30", "11:25", "COURSE"], ["5e heure", "11:25", "12:20", "COURSE"], ["Pause déjeuner", "12:20", "15:00", "BREAK"], ["6e heure", "15:00", "15:55", "COURSE"], ["7e heure", "15:55", "16:50", "COURSE"]] as const;
export async function createDefaultSlots() {
  const u = await authorize("schedule", "update");
  await run("/emploi-du-temps/creneaux", async () => {
    if (await db.timeSlot.count()) throw new UserError("Des créneaux existent déjà.");
    await db.timeSlot.createMany({ data: DEFAULT_SLOTS.map(([label, startTime, endTime, kind], i) => ({ label, startTime, endTime, kind, position: i + 1 })) });
    await audit({ userId: u.id, action: "SLOT_DEFAULTS", entity: "TimeSlot" });
    return "/emploi-du-temps/creneaux";
  });
}

/** Applique la proposition : elle est recalculée à l'instant T, puis écrite en une transaction ; la base refuse tout conflit. Ne touche jamais l'existant. */
export async function applyGeneration(fd: FormData) {
  const u = await authorize("schedule", "create");
  const scope = String(fd.get("scope") || "all"), back = `/emploi-du-temps/generer?scope=${scope}`;
  await run(back, async () => {
    const g = await loadGenerationInput(scope);
    if (g.noSlots) throw new UserError("Définissez d'abord les créneaux de cours.");
    if (!g.gen.placements.length) throw new UserError("Rien à placer : toutes les matières ont déjà leur volume horaire.");
    try { await db.lesson.createMany({ data: g.gen.placements.map((p) => ({ yearId: g.y.id, classSubjectId: p.classSubjectId, classroomId: p.classroomId, teacherId: p.teacherId, roomId: p.roomId, day: p.day, slotId: p.slotId, createdById: u.id })) }); }
    catch (e) { if (dup(e)) throw new UserError("L'emploi du temps a été modifié entre-temps : relancez la simulation."); throw e; }
    await audit({ userId: u.id, action: "SCHEDULE_GENERATE", entity: "Lesson", after: { scope, created: g.gen.placements.length, unplaced: g.gen.unplaced.length } });
    return `${back}&ok=${g.gen.placements.length}`;
  });
}
