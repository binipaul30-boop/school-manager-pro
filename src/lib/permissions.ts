import type { Role } from "@prisma/client";

export type Action = "read" | "create" | "update" | "delete" | "validate" | "print" | "export";
export type Resource =
  | "dashboard" | "students" | "enrollments" | "classes" | "teachers" | "staff"
  | "grades" | "reports" | "absences" | "finance" | "users" | "audit" | "settings" | "exams" | "examDocs" | "schedule" | "library" | "canteen" | "transport" | "agenda";

const ALL: Action[] = ["read", "create", "update", "delete", "validate", "print", "export"];
const RW: Action[] = ["read", "create", "update", "print", "export"];
const R: Action[] = ["read", "print"];

// Matrice rôle × ressource. Tout ce qui n'est pas listé est interdit.
// La restriction par ligne (un enseignant → ses classes, un parent → ses enfants)
// est appliquée par studentScope() / scopes de requête, pas ici.
export const PERMS: Record<Resource, Partial<Record<Role, Action[]>>> = {
  dashboard:   { ADMIN: ALL, DIRECTOR: R, CENSEUR: R, EDUCATOR: R, SECRETARY: R, ACCOUNTANT: R, TEACHER: R, PARENT: R, STUDENT: R },
  students:    { ADMIN: ALL, DIRECTOR: ["read", "print", "export", "validate"], CENSEUR: RW, EDUCATOR: ["read", "print"], SECRETARY: RW, ACCOUNTANT: ["read"], TEACHER: ["read"], PARENT: R, STUDENT: R },
  enrollments: { ADMIN: ALL, DIRECTOR: ["read", "validate", "print"], CENSEUR: [...RW, "validate"], SECRETARY: RW },
  classes:     { ADMIN: ALL, DIRECTOR: ["read", "print"], CENSEUR: [...RW, "validate"], EDUCATOR: ["read"], SECRETARY: ["read", "print"], TEACHER: ["read"] },
  teachers:    { ADMIN: ALL, DIRECTOR: ["read", "print", "export"], CENSEUR: ["read"], SECRETARY: RW },
  staff:       { ADMIN: ALL, DIRECTOR: ["read", "print", "export"], SECRETARY: ["read"] },
  grades:      { ADMIN: ALL, DIRECTOR: ["read", "validate"], CENSEUR: ["read", "validate", "print"], TEACHER: ["read", "create", "update"], PARENT: ["read"], STUDENT: ["read"] },
  reports:     { ADMIN: ALL, DIRECTOR: ["read", "validate", "print", "export"], CENSEUR: ["read", "update", "validate", "print", "export"], TEACHER: ["read", "update"], SECRETARY: ["read", "print"], PARENT: R, STUDENT: R },
  absences:    { ADMIN: ALL, DIRECTOR: ["read", "print"], CENSEUR: RW, EDUCATOR: RW, TEACHER: ["read", "create"], PARENT: ["read"], STUDENT: ["read"] },
  finance:     { ADMIN: ALL, DIRECTOR: ["read", "print", "export", "validate"], ACCOUNTANT: [...RW, "validate"], SECRETARY: ["read", "create", "print"], PARENT: ["read", "print"] },
  // exams = calendrier (visible de plusieurs profils) ; examDocs = sujets (confidentiels, accès restreint)
  exams:       { ADMIN: ALL, DIRECTOR: ["read", "validate", "print", "export"], CENSEUR: [...RW, "validate", "delete"], EDUCATOR: R, SECRETARY: R, TEACHER: ["read", "create", "update", "print"], PARENT: R, STUDENT: R },
  examDocs:    { ADMIN: ALL, DIRECTOR: ["read", "validate", "print", "export"], CENSEUR: [...RW, "validate"], TEACHER: ["read", "create", "update", "print", "export"], PARENT: ["read"], STUDENT: ["read"] },
  schedule:    { ADMIN: ALL, DIRECTOR: ["read", "print", "export"], CENSEUR: [...RW, "delete"], EDUCATOR: R, SECRETARY: R, TEACHER: R, PARENT: R, STUDENT: R },
  library:     { ADMIN: ALL, DIRECTOR: R, CENSEUR: RW, EDUCATOR: RW, SECRETARY: RW },
  canteen:     { ADMIN: ALL, DIRECTOR: R, SECRETARY: RW, ACCOUNTANT: R },
  transport:   { ADMIN: ALL, DIRECTOR: R, SECRETARY: RW, ACCOUNTANT: R },
  agenda:      { ADMIN: ALL, DIRECTOR: RW, CENSEUR: RW, SECRETARY: RW, EDUCATOR: R, TEACHER: R, PARENT: R, STUDENT: R },
  users:       { ADMIN: ALL },
  audit:       { ADMIN: ["read", "export"], DIRECTOR: ["read"] },
  settings:    { ADMIN: ALL, DIRECTOR: ["read"] },
};

export const can = (role: Role, res: Resource, action: Action) =>
  PERMS[res][role]?.includes(action) ?? false;
