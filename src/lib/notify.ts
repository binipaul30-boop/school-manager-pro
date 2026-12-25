import "server-only";
import type { Prisma } from "@prisma/client";
import { KIND_LABEL, parentMessage } from "./discipline";

/**
 * Prévient les parents : une notification interne (si le parent a un compte) ET un SMS placé dans la file d'envoi.
 * Aucun SMS ne part réellement tant qu'un fournisseur n'est pas branché : l'établissement les transmet depuis la file.
 */
export async function notifyGuardians(tx: Prisma.TransactionClient, enrollmentId: string, p: { kind: string; date: Date; sanction?: string | null; minutes?: number | null; absenceId: string }) {
  const [en, school] = await Promise.all([
    tx.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, include: { student: { include: { guardians: { include: { guardian: { include: { user: true } } } } } } } }),
    tx.setting.findFirst({ where: { key: "school.name" } }),
  ]);
  const name = `${en.student.firstName} ${en.student.lastName}`, body = parentMessage({ school: school?.value ?? "L'établissement", student: name, kind: p.kind, date: p.date, sanction: p.sanction, minutes: p.minutes });
  let n = 0;
  for (const g of en.student.guardians) {
    if (g.guardian.user) await tx.notification.create({ data: { userId: g.guardian.user.id, title: `${KIND_LABEL[p.kind]} · ${name}`, body, link: `/vie-scolaire/eleve/${enrollmentId}` } });
    await tx.smsOutbox.create({ data: { toPhone: g.guardian.phone, body, guardianId: g.guardianId, absenceId: p.absenceId } });
    n++;
  }
  if (n) await tx.absence.update({ where: { id: p.absenceId }, data: { notifiedAt: new Date() } });
  return n;
}
