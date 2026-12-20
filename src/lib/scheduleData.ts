import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { UserError } from "./errors";
import { generate, type GenCS } from "./timetable";

type Tx = Prisma.TransactionClient | typeof db;
/** Jours de cours configurés (réglage « schedule.days », ex. « 1,2,3,4,5 ») ; lundi-vendredi par défaut. */
export async function getDays(tx: Tx = db) {
  const s = await tx.setting.findFirst({ where: { key: "schedule.days" } });
  const d = (s?.value ?? "1,2,3,4,5").split(",").map(Number).filter((x) => x >= 1 && x <= 7);
  return [...new Set(d)].sort((a, b) => a - b);
}
export const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Charge tout ce qu'il faut pour générer (ou simuler) : matières à placer, créneaux, jours, salles et séances existantes de toute l'année. */
export async function loadGenerationInput(scope: string) {
  const y = await db.academicYear.findFirst({ where: { current: true } });
  if (!y) throw new UserError("Aucune année scolaire courante.");
  const [css, slots, days, rooms, existing, counts] = await Promise.all([
    db.classSubject.findMany({ where: { classroom: { yearId: y.id }, ...(scope && scope !== "all" ? { classroomId: scope } : {}) }, include: { classroom: true, subject: true, teacher: true }, orderBy: { id: "asc" } }),
    db.timeSlot.findMany({ orderBy: { position: "asc" } }), getDays(), db.room.findMany(),
    db.lesson.findMany({ where: { yearId: y.id } }),
    db.enrollment.groupBy({ by: ["classroomId"], where: { yearId: y.id, status: { in: ["ENROLLED", "PENDING"] } }, _count: true }),
  ]);
  const n = new Map(counts.map((c) => [c.classroomId, c._count]));
  const classSubjects: GenCS[] = css.map((c) => ({ id: c.id, classroomId: c.classroomId, teacherId: c.teacherId, weeklyHours: c.weeklyHours, classroomRoomId: c.classroom.roomId, enrolled: n.get(c.classroomId) ?? 0 }));
  const gen = generate({ classSubjects, slots: slots.map((s) => ({ id: s.id, position: s.position, kind: s.kind })), days, rooms: rooms.map((r) => ({ id: r.id, capacity: r.capacity, status: r.status, isClassroom: r.type === "CLASSROOM" })), existing: existing.map((l) => ({ id: l.id, classroomId: l.classroomId, teacherId: l.teacherId, roomId: l.roomId, classSubjectId: l.classSubjectId, day: l.day, slotId: l.slotId })) });
  return { y, css, gen, noSlots: !slots.some((s) => s.kind === "COURSE") };
}

