import type { Prisma } from "@prisma/client";
export type Kind = "teacher" | "staff";
export const CONTRACT: Record<string, string> = { CDI: "CDI", CDD: "CDD", VACATAIRE: "Vacataire", STAGE: "Stage" };
export const WSTATUS: Record<string, string> = { ACTIVE: "Actif", LEAVE: "En congé", SUSPENDED: "Suspendu", LEFT: "Parti" };
export const RES = { teacher: "teachers", staff: "staff" } as const;
export const BASE = { teacher: "/enseignants", staff: "/personnel" } as const;
export const PREFIX = { teacher: "ENS", staff: "PER" } as const;
export const nameWhere = (q?: string): { OR: Prisma.TeacherWhereInput[] } | Record<string, never> =>
  q ? { OR: [{ lastName: { contains: q, mode: "insensitive" } }, { firstName: { contains: q, mode: "insensitive" } }, { matricule: { contains: q, mode: "insensitive" } }] } : {};
