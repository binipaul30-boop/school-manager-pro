"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { DISTINCTIONS, HEAVY_SANCTIONS, SANCTIONS } from "@/lib/discipline";
import { notifyGuardians } from "@/lib/notify";
import { canActOnClass } from "@/lib/vieScolaire";

const emp = (v: unknown) => (v === "" ? undefined : v);
const utcDay = (s: string) => { const d = new Date(s + "T00:00:00Z"); if (isNaN(d.getTime())) throw new UserError("Date invalide."); return d; };
const notFuture = (d: Date) => { if (d.getTime() > Date.now()) throw new UserError("La date ne peut pas être dans le futur."); };
const reasonOf = (fd: FormData, min = 5) => { const r = String(fd.get("reason") ?? "").trim(); if (r.length < min) throw new UserError(`Indiquez le motif (${min} caractères minimum).`); return r.slice(0, 300); };

/** Appel en classe : un enregistrement par élève absent ou en retard ; la ré-enregistrement corrige sans doublon ni double notification. */
export async function saveRollCall(fd: FormData) {
  const u = await authorize("absences", "create");
  const classroomId = String(fd.get("classroomId")), date = String(fd.get("date")), back = `/vie-scolaire/appel?classroom=${classroomId}&date=${date}`;
  await run(back, async () => {
    const day = utcDay(date); notFuture(day);
    if (!(await canActOnClass(u, classroomId))) throw new UserError("Vous ne pouvez faire l'appel que dans vos classes.");
    let created = 0, voided = 0;
    await db.$transaction(async (tx) => {
      const ens = await tx.enrollment.findMany({ where: { classroomId, status: "ENROLLED", student: { deletedAt: null } } });
      const next = new Date(day.getTime() + 864e5);
      for (const en of ens) {
        const st = String(fd.get("st_" + en.id) ?? "P"), want = st === "A" ? "ABSENCE" : st === "L" ? "LATE" : null;
        const min = Number(fd.get("min_" + en.id) || 0), minutes = st === "L" && Number.isFinite(min) && min > 0 && min <= 240 ? Math.round(min) : null;
        const rows = await tx.absence.findMany({ where: { enrollmentId: en.id, date: { gte: day, lt: next }, kind: { in: ["ABSENCE", "LATE"] }, voidedAt: null } });
        for (const r of rows.filter((r) => r.kind !== want)) { await tx.absence.update({ where: { id: r.id }, data: { voidedAt: new Date(), voidedById: u.id, voidReason: "Correction d'appel" } }); voided++; }
        const keep = rows.find((r) => r.kind === want);
        if (!want) continue;
        if (keep) { if (keep.lateMinutes !== minutes) await tx.absence.update({ where: { id: keep.id }, data: { lateMinutes: minutes } }); continue; }
        const a = await tx.absence.create({ data: { enrollmentId: en.id, kind: want, date: day, lateMinutes: minutes, recordedById: u.id } });
        await notifyGuardians(tx, en.id, { kind: want, date: day, minutes, absenceId: a.id }); created++;
      }
    });
    await audit({ userId: u.id, action: "ROLL_CALL", entity: "Classroom", entityId: classroomId, after: { date, created, voided } });
    return back + "&ok=" + created;
  });
}

const incidentSchema = z.object({
  enrollmentId: z.string().min(1), kind: z.enum(["WARNING", "SANCTION", "DISTINCTION"], { message: "Type invalide" }), date: z.string().min(1, "Date obligatoire"),
  reason: z.string().trim().min(5, "Décrivez les faits (5 caractères minimum)").max(300), type: z.preprocess(emp, z.string().optional()), notify: z.preprocess((v) => v === "on", z.boolean()),
});
/** Avertissement, sanction ou distinction. Sanctions : habilitation requise ; exclusions : censeur ou administrateur. */
export async function recordIncident(fd: FormData) {
  const u = await authorize("absences", "create");
  const enrollmentId = String(fd.get("enrollmentId")), back = `/vie-scolaire/eleve/${enrollmentId}`;
  await run(back, async () => {
    const v = parse(incidentSchema, fd), day = utcDay(v.date); notFuture(day);
    const en = await db.enrollment.findUniqueOrThrow({ where: { id: enrollmentId } });
    if (!(await canActOnClass(u, en.classroomId))) throw new UserError("Vous ne pouvez saisir que pour vos classes.");
    if (v.kind === "SANCTION") {
      if (!can(u.role, "absences", "update")) throw new UserError("Une sanction doit être prononcée par la vie scolaire ou la direction : signalez les faits par un avertissement.");
      if (!v.type || !(SANCTIONS as readonly string[]).includes(v.type)) throw new UserError("Choisissez le type de sanction.");
      if (HEAVY_SANCTIONS.includes(v.type) && u.role !== "CENSEUR" && u.role !== "ADMIN") throw new UserError("Une exclusion ne peut être prononcée que par le censeur ou l'administrateur.");
    }
    if (v.kind === "DISTINCTION" && (!v.type || !(DISTINCTIONS as readonly string[]).includes(v.type))) throw new UserError("Choisissez la distinction.");
    await db.$transaction(async (tx) => {
      const a = await tx.absence.create({ data: { enrollmentId, kind: v.kind, date: day, reason: v.reason, sanction: v.kind === "WARNING" ? null : v.type, recordedById: u.id } });
      if (v.notify) await notifyGuardians(tx, enrollmentId, { kind: v.kind, date: day, sanction: v.type, absenceId: a.id });
      await audit({ userId: u.id, action: "INCIDENT_" + v.kind, entity: "Absence", entityId: a.id, after: { enrollmentId, type: v.type ?? null } });
    });
    return back;
  });
}

/** Justification d'une absence ou d'un retard : motif conservé, auteur et date tracés. */
export async function justifyAbsence(fd: FormData) {
  const u = await authorize("absences", "update");
  const id = String(fd.get("id")), a0 = await db.absence.findUniqueOrThrow({ where: { id } }), back = String(fd.get("back") || `/vie-scolaire/eleve/${a0.enrollmentId}`);
  await run(back, async () => {
    const note = reasonOf(fd, 3);
    if (a0.voidedAt) throw new UserError("Cette saisie est annulée.");
    if (a0.kind !== "ABSENCE" && a0.kind !== "LATE") throw new UserError("Seuls une absence ou un retard se justifient.");
    if (a0.justified) throw new UserError("Déjà justifié.");
    await db.absence.update({ where: { id }, data: { justified: true, justifiedAt: new Date(), justifiedById: u.id, justification: note } });
    await audit({ userId: u.id, action: "JUSTIFY", entity: "Absence", entityId: id, after: { note } });
    return back;
  });
}

/** Correction d'une erreur de saisie : annulation motivée, jamais de suppression (l'historique disciplinaire reste fiable). */
export async function voidRecord(fd: FormData) {
  const u = await authorize("absences", "update");
  const id = String(fd.get("id")), a0 = await db.absence.findUniqueOrThrow({ where: { id } }), back = String(fd.get("back") || `/vie-scolaire/eleve/${a0.enrollmentId}`);
  await run(back, async () => {
    const reason = reasonOf(fd);
    if (a0.voidedAt) throw new UserError("Déjà annulée.");
    if (a0.kind === "SANCTION" && a0.sanction && HEAVY_SANCTIONS.includes(a0.sanction) && u.role !== "CENSEUR" && u.role !== "ADMIN") throw new UserError("Seul le censeur ou l'administrateur peut annuler une exclusion.");
    await db.absence.update({ where: { id }, data: { voidedAt: new Date(), voidedById: u.id, voidReason: reason } });
    await audit({ userId: u.id, action: "VOID_RECORD", entity: "Absence", entityId: id, before: { kind: a0.kind }, after: { reason } });
    return back;
  });
}

export async function setSmsStatus(fd: FormData) {
  const u = await authorize("absences", "update");
  const id = String(fd.get("id")), status = String(fd.get("status"));
  await run("/vie-scolaire/sms", async () => {
    if (status !== "SENT" && status !== "FAILED") throw new UserError("Statut invalide.");
    await db.smsOutbox.update({ where: { id }, data: { status, sentAt: status === "SENT" ? new Date() : null, sentById: u.id } });
    await audit({ userId: u.id, action: "SMS_" + status, entity: "SmsOutbox", entityId: id });
    return "/vie-scolaire/sms";
  });
}

/** Marque comme lues les notifications de l'utilisateur connecté (jamais celles d'un autre). */
export async function markNotificationsRead() {
  const { requireUser } = await import("@/lib/auth");
  const u = await requireUser();
  await db.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
  await run("/notifications", async () => "/notifications");
}
