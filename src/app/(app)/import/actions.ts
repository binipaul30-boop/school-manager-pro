"use server";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit, authorize, requireFeature } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { UserError } from "@/lib/errors";
import { run } from "@/lib/flash";
import { nextSeq, formatMatricule } from "@/lib/sequence";
import { bulkCharges } from "@/lib/fees";
import { FIELD_LABEL, mapHeaders, norm, type ImportType } from "@/lib/import/columns";
import { ImportFileError, readTable } from "@/lib/import/parse";
import { personKey, recheck, studentKey, validateRows, type Ctx, type PersonRow, type StudentRow } from "@/lib/import/validate";

const TYPES: ImportType[] = ["students", "teachers", "staff"];
const NEEDS: Record<ImportType, [Parameters<typeof authorize>[0], Parameters<typeof authorize>[1]][]> = { students: [["students", "create"], ["enrollments", "create"]], teachers: [["teachers", "create"]], staff: [["staff", "create"]] };
const asType = (v: unknown): ImportType => { if (!TYPES.includes(v as ImportType)) throw new UserError("Type d'import inconnu."); return v as ImportType; };
async function authFor(type: ImportType) { await requireFeature("import"); let u = await authorize(NEEDS[type][0][0], NEEDS[type][0][1]); for (const [r, a] of NEEDS[type].slice(1)) u = await authorize(r, a); return u; }

/** Contexte de contrôle lu en base : classes de l'année avec leurs places occupées, élèves, matricules et personnes déjà présents. */
async function buildCtx(type: ImportType): Promise<Ctx & { yearId?: string }> {
  const today = new Date();
  if (type === "students") {
    const year = await db.academicYear.findFirst({ where: { current: true } });
    if (!year) throw new UserError("Aucune année scolaire courante : créez-la avant d'importer des élèves.");
    const [rooms, used, studs] = await Promise.all([
      db.classroom.findMany({ where: { yearId: year.id } }), db.enrollment.groupBy({ by: ["classroomId"], where: { yearId: year.id, status: { in: ["ENROLLED", "PENDING"] } }, _count: true }),
      db.student.findMany({ where: { deletedAt: null }, select: { lastName: true, firstName: true, birthDate: true, matricule: true } }),
    ]);
    const u = new Map(used.map((x) => [x.classroomId, x._count]));
    return { today, yearId: year.id, classrooms: rooms.map((c) => ({ id: c.id, name: c.name, capacity: c.capacity, used: u.get(c.id) ?? 0 })),
      studentKeys: new Set(studs.map((s) => studentKey(s.lastName, s.firstName, s.birthDate ? s.birthDate.toISOString().slice(0, 10) : null))), matricules: new Set(studs.map((s) => s.matricule.toUpperCase())), personKeys: new Set() };
  }
  const people = type === "teachers" ? await db.teacher.findMany({ select: { lastName: true, firstName: true, sex: true, email: true } }) : await db.staff.findMany({ select: { lastName: true, firstName: true, sex: true, email: true } });
  return { today, classrooms: [], studentKeys: new Set(), matricules: new Set(), personKeys: new Set(people.map((p) => personKey(p.lastName, p.firstName, p.sex, p.email))) };
}

export type PreviewState = { error?: string } | undefined;
/** Étape 1 : lire et contrôler le fichier. RIEN n'est écrit dans les tables métier ; on enregistre seulement un aperçu. */
export async function previewImport(_: PreviewState, fd: FormData): Promise<PreviewState> {
  let id: string;
  try {
    const type = asType(fd.get("type")), u = await authFor(type), f = fd.get("file");
    if (!(f instanceof File) || f.size === 0) throw new UserError("Choisissez un fichier .xlsx ou .csv.");
    let table: Awaited<ReturnType<typeof readTable>>;
    try { table = await readTable(f.name, new Uint8Array(await f.arrayBuffer())); } catch (e) { if (e instanceof ImportFileError) throw new UserError(e.message); throw e; }
    const map = mapHeaders(table.headers, type);
    if (map.missing.length) throw new UserError(`Colonnes obligatoires introuvables : ${map.missing.map((m) => FIELD_LABEL[m]).join(", ")}. Colonnes trouvées : ${table.headers.filter((h) => h !== null && String(h).trim()).map(String).join(", ") || "aucune"}. Téléchargez le modèle pour voir les en-têtes attendus.`);
    const r = validateRows(type, table.rows, map.index, await buildCtx(type));
    if (!r.stats.read) throw new UserError("Aucune ligne de données sous les en-têtes.");
    const job = await db.importJob.create({ data: { type, filename: f.name.slice(0, 120), rows: r.valid as unknown as Prisma.InputJsonValue, issues: r.issues.slice(0, 1000) as unknown as Prisma.InputJsonValue, stats: { ...r.stats, unknown: map.unknown } as unknown as Prisma.InputJsonValue, truncated: r.issues.length > 1000, createdById: u.id } });
    await audit({ userId: u.id, action: "IMPORT_PREVIEW", entity: "ImportJob", entityId: job.id, after: { type, ...r.stats } });
    id = job.id;
  } catch (e) { if (e instanceof UserError) return { error: e.message }; throw e; }
  redirect(`/import/${id}`);
}

/** Étape 2 : écriture, atomique (tout ou rien). Le passage PREVIEW → COMMITTED sert de verrou : un double clic n'importe jamais deux fois. */
export async function commitImport(fd: FormData) {
  const id = String(fd.get("id")), to = `/import/${id}`;
  const job0 = await db.importJob.findUniqueOrThrow({ where: { id } }), type = asType(job0.type), u = await authFor(type);
  await run(to, async () => {
    if (job0.createdById !== u.id && u.role !== "ADMIN") throw new UserError("Cet import appartient à un autre utilisateur.");
    const ctx = await buildCtx(type), rc = recheck(type, job0.rows as unknown as (StudentRow | PersonRow)[], ctx);
    const created = await db.$transaction(async (tx) => {
      const lock = await tx.importJob.updateMany({ where: { id, status: "PREVIEW" }, data: { status: "COMMITTED", committedAt: new Date(), created: rc.ok.length, skipped: rc.skipped.length } });
      if (lock.count !== 1) throw new UserError("Cet import a déjà été traité ou annulé.");
      if (type === "students") await writeStudents(tx, rc.ok as StudentRow[], ctx, can(u.role, "enrollments", "validate"));
      else await writePeople(tx, type, rc.ok as PersonRow[]);
      return rc.ok.length;
    }, { timeout: 120_000, maxWait: 10_000 });
    await audit({ userId: u.id, action: "IMPORT_COMMIT", entity: "ImportJob", entityId: id, after: { type, created, skippedAtCommit: rc.skipped.length } });
    return to + "?done=1";
  });
}

async function writeStudents(tx: Prisma.TransactionClient, rows: StudentRow[], ctx: Ctx & { yearId?: string }, validated: boolean) {
  const year = await tx.academicYear.findUniqueOrThrow({ where: { id: ctx.yearId! } }), status = validated ? "ENROLLED" : "PENDING";
  const phones = [...new Set(rows.map((r) => r.guardianPhone))], guardians = new Map<string, string>();
  for (const g of await tx.guardian.findMany({ where: { phone: { in: phones } } })) guardians.set(norm(g.name) + "|" + g.phone, g.id);   // un parent déjà connu est réutilisé (frères et sœurs)
  const rooms = await tx.classroom.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.classroomId))] } }, include: { level: true } }), level = new Map(rooms.map((c) => [c.id, c.level.code]));
  const used = new Set(ctx.matricules), made: { enrollmentId: string; levelCode: string }[] = [];
  for (const r of rows) {
    let mat = r.matricule?.toUpperCase() ?? null;
    if (!mat) do { mat = formatMatricule(year.label, await nextSeq(tx, "matricule:" + year.label)); } while (used.has(mat));
    used.add(mat);
    const gk = norm(r.guardianName) + "|" + r.guardianPhone, gid = guardians.get(gk);
    const s = await tx.student.create({
      data: { matricule: mat, lastName: r.lastName, firstName: r.firstName, sex: r.sex, birthDate: r.birthDate ? new Date(r.birthDate + "T00:00:00Z") : null, birthPlace: r.birthPlace, nationality: r.nationality, address: r.address, phone: r.phone, previousSchool: r.previousSchool, lastClass: r.lastClass,
        guardians: { create: { guardian: gid ? { connect: { id: gid } } : { create: { name: r.guardianName, phone: r.guardianPhone, relation: r.guardianRelation } } } },
        enrollments: { create: { yearId: year.id, classroomId: r.classroomId, status, kind: "NEW" } } },
      include: { guardians: { select: { guardianId: true } }, enrollments: { select: { id: true } } },
    });
    if (!gid) guardians.set(gk, s.guardians[0].guardianId);
    made.push({ enrollmentId: s.enrollments[0].id, levelCode: level.get(r.classroomId)! });
  }
  if (validated) await bulkCharges(tx, year.id, made);
}
async function writePeople(tx: Prisma.TransactionClient, type: "teachers" | "staff", rows: PersonRow[]) {
  const key = type === "teachers" ? "teacher" : "staff", prefix = type === "teachers" ? "ENS" : "PER";
  for (const r of rows) {
    const matricule = prefix + String(await nextSeq(tx, "matricule:" + key)).padStart(4, "0");
    const base = { matricule, lastName: r.lastName, firstName: r.firstName, sex: r.sex, phone: r.phone, email: r.email, contract: r.contract as "CDI", status: r.status as "ACTIVE", hiredOn: r.hiredOn ? new Date(r.hiredOn + "T00:00:00Z") : null };
    if (type === "teachers") await tx.teacher.create({ data: { ...base, address: r.address, qualification: r.qualification } });
    else await tx.staff.create({ data: { ...base, function: r.function ?? "" } });
  }
}

export async function cancelImport(fd: FormData) {
  const id = String(fd.get("id")), job = await db.importJob.findUniqueOrThrow({ where: { id } }), u = await authFor(asType(job.type));
  await run(`/import/${id}`, async () => {
    if (job.createdById !== u.id && u.role !== "ADMIN") throw new UserError("Cet import appartient à un autre utilisateur.");
    const r = await db.importJob.updateMany({ where: { id, status: "PREVIEW" }, data: { status: "CANCELLED" } });
    if (r.count !== 1) throw new UserError("Cet import a déjà été traité.");
    await audit({ userId: u.id, action: "IMPORT_CANCEL", entity: "ImportJob", entityId: id });
    return "/import";
  });
}
