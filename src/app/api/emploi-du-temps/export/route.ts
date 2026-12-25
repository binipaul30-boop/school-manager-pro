import { NextResponse } from "next/server";
import { allowed, audit, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cell } from "@/lib/csv";
import { DAY_NAME } from "@/lib/timetable";

export async function GET() {
  const u = await currentUser();
  if (!u || !await allowed(u, "schedule", "export")) return new NextResponse("Forbidden", { status: 403 });
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return new NextResponse("Aucune année courante", { status: 409 });
  const [lessons, slots, rooms] = await Promise.all([
    db.lesson.findMany({ where: { yearId: year.id }, include: { classSubject: { include: { subject: true, classroom: true, teacher: true } } } }), db.timeSlot.findMany(), db.room.findMany()]);
  const slot = new Map(slots.map((s) => [s.id, s])), room = new Map(rooms.map((r) => [r.id, r.code]));
  const rows = lessons.map((l) => ({ l, s: slot.get(l.slotId)! })).sort((a, b) => a.l.classSubject.classroom.name.localeCompare(b.l.classSubject.classroom.name) || a.l.day - b.l.day || a.s.position - b.s.position)
    .map(({ l, s }) => [l.classSubject.classroom.name, DAY_NAME[l.day], s.label, s.startTime, s.endTime, l.classSubject.subject.name, l.classSubject.teacher ? `${l.classSubject.teacher.lastName} ${l.classSubject.teacher.firstName}` : "", l.roomId ? room.get(l.roomId) ?? "" : ""]);
  await audit({ userId: u.id, action: "EXPORT", entity: "Lesson", after: { rows: rows.length } });
  return new NextResponse("\ufeff" + [["Classe", "Jour", "Créneau", "Début", "Fin", "Matière", "Enseignant", "Salle"], ...rows].map((r) => r.map(cell).join(";")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="emploi-du-temps-${year.label}.csv"`, "Cache-Control": "private, no-store" } });
}
