import { z } from "zod";

const phone = z.string().trim().regex(/^\+?[0-9 .-]{8,18}$/, "Numéro de téléphone invalide");
const optional = (s: z.ZodString) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());

export const studentSchema = z.object({
  lastName: z.string().trim().min(1, "Le nom est obligatoire").max(80),
  firstName: z.string().trim().min(1, "Le prénom est obligatoire").max(120),
  sex: z.enum(["M", "F"], { message: "Le sexe est obligatoire" }),
  birthDate: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.date().optional()).refine(
    (d) => { if (!d) return true; const age = (Date.now() - d.getTime()) / 3.15576e10; return age >= 4 && age <= 30; },
    "Date de naissance invraisemblable (âge hors de 4 à 30 ans)"),
  birthPlace: optional(z.string().trim().max(120)),
  nationality: z.string().trim().max(60).default("Ivoirienne"),
  address: optional(z.string().trim().max(200)),
  phone: z.preprocess((v) => (v === "" ? undefined : v), phone.optional()),
  previousSchool: optional(z.string().trim().max(120)),
  lastClass: optional(z.string().trim().max(60)),
  classroomId: z.string().min(1, "La classe d'affectation est obligatoire"),
  guardianName: z.string().trim().min(1, "Le nom du parent ou tuteur est obligatoire").max(120),
  guardianPhone: phone,
  guardianRelation: optional(z.string().trim().max(40)),
  force: z.preprocess((v) => v === "on", z.boolean()),
});
export type StudentInput = z.infer<typeof studentSchema>;

// ---- Phase 3 : années, classes, barèmes, enseignants, personnel ----
const emp = (v: unknown) => (v === "" ? undefined : v);
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess(emp, s.optional());
const phoneRe = /^\+?[0-9 .-]{8,18}$/;

export const yearSchema = z.object({
  label: z.string().trim().regex(/^\d{4}-\d{4}$/, "Format attendu : 2026-2027"),
  startsOn: z.coerce.date({ message: "Date de début invalide" }),
  endsOn: z.coerce.date({ message: "Date de fin invalide" }),
  copyFrom: opt(z.string()),
}).refine((v) => v.endsOn > v.startsOn, "La fin de l'année doit suivre son début")
  .refine((v) => { const [a, b] = v.label.split("-").map(Number); return b === a + 1; }, "Les deux années doivent se suivre (ex. 2026-2027)");

export const classroomSchema = z.object({
  yearId: z.string().min(1), levelId: z.string().min(1, "Le niveau est obligatoire"),
  name: z.string().trim().min(1, "Le nom de la classe est obligatoire").max(40),
  series: opt(z.string().trim().max(20)),
  capacity: z.coerce.number({ message: "Capacité invalide" }).int().min(1, "Capacité minimale : 1").max(120, "Capacité maximale : 120"),
  roomId: opt(z.string()), headTeacherId: opt(z.string()),
});

export const feeSchema = z.object({
  yearId: z.string().min(1), kind: z.enum(["REGISTRATION", "TUITION", "CANTEEN", "TRANSPORT", "OTHER"]),
  label: z.string().trim().min(1, "L'intitulé est obligatoire").max(80),
  amount: z.coerce.number({ message: "Montant invalide" }).int("Montant entier en FCFA").min(1, "Montant minimal : 1 FCFA").max(10_000_000),
  levelCode: opt(z.string()),
});

export const classSubjectSchema = z.object({
  classroomId: z.string().min(1), subjectId: z.string().min(1, "Choisissez une matière"), teacherId: opt(z.string()),
  coef: z.coerce.number().int().min(1, "Coefficient minimal : 1").max(10),
  weeklyHours: z.coerce.number().int().min(1, "Volume horaire minimal : 1 h").max(20),
});

const person = {
  lastName: z.string().trim().min(1, "Le nom est obligatoire").max(80),
  firstName: z.string().trim().min(1, "Le prénom est obligatoire").max(120),
  sex: z.enum(["M", "F"], { message: "Le sexe est obligatoire" }),
  phone: z.preprocess(emp, z.string().trim().regex(phoneRe, "Numéro de téléphone invalide").optional()),
  email: opt(z.string().trim().email("Adresse e-mail invalide")),
  contract: z.enum(["CDI", "CDD", "VACATAIRE", "STAGE"]),
  status: z.enum(["ACTIVE", "LEAVE", "SUSPENDED", "LEFT"]),
  hiredOn: z.preprocess(emp, z.coerce.date().optional()),
  salary: z.preprocess(emp, z.coerce.number().int().min(0, "Salaire invalide").max(10_000_000).default(0)),
};
export const teacherSchema = z.object({ ...person, address: opt(z.string().trim().max(200)), qualification: opt(z.string().trim().max(120)) });
export const staffSchema = z.object({ ...person, function: z.string().trim().min(1, "La fonction est obligatoire").max(80) });

// ---- Phase 3bis : comptes utilisateurs ----
export const userSchema = z.object({
  name: z.string().trim().min(2, "Le nom est obligatoire").max(120),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
  role: z.enum(["ADMIN", "DIRECTOR", "CENSEUR", "EDUCATOR", "SECRETARY", "ACCOUNTANT", "TEACHER", "PARENT", "STUDENT"], { message: "Rôle invalide" }),
  teacherId: opt(z.string()), studentId: opt(z.string()), guardianId: opt(z.string()),
});
