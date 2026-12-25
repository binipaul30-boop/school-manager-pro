/**
 * Preuve d'isolation sur une VRAIE base PostgreSQL (npm run test:db). Crée deux établissements jetables dans
 * la base pointée par les variables d'environnement : à exécuter sur une base de TEST, jamais en production.
 */
import { createRequire } from "node:module";
import { db } from "../../src/lib/db";
import { makeClient } from "../../src/lib/prismaClient";
import { withSchool } from "../../src/lib/tenant";
import { PLANS, provisionSchool } from "../../src/lib/provision";
import { checkCredentials, LIMITS } from "../../src/lib/login";
import { hashPassword } from "../../src/lib/hash";
import { confirmPayment, requestPayment, signWebhook, verifyWebhook } from "../../src/lib/billing";
import { subscriptionState, hasFeature } from "../../src/lib/features";
import { can, PERMS } from "../../src/lib/permissions";

const require = createRequire(import.meta.url);
const platform = makeClient(process.env.DATABASE_PLATFORM_URL);
let passed = 0, failed = 0;
const check = (name: string, ok: boolean) => { if (ok) passed++; else { failed++; console.log("FAIL " + name); } };
const refused = async (fn: () => Promise<unknown>) => { try { await fn(); return false; } catch { return true; } };

/* eslint-disable @typescript-eslint/no-explicit-any */
const d = db as any, p = platform as any;
const lower = (m: string) => m[0].toLowerCase() + m.slice(1);

async function main() {
  const run = Date.now().toString(36);
  for (const pl of PLANS) await platform.plan.upsert({ where: { code: pl.code }, update: {}, create: pl });
  const plan = await platform.plan.findUniqueOrThrow({ where: { code: "PREMIUM" } });
  const hash = await hashPassword("Motdepasse-Test1");
  const mk = (x: string) => provisionSchool(platform, { code: `T${x}-${run}`.toUpperCase(), name: `Test ${x}`, planId: plan.id, trialDays: 30, adminName: "Admin", adminEmail: `${x}-${run}@test.local`, passwordHash: hash });
  const A = await mk("a"), B = await mk("b");

  // Un jeu de données de B couvrant les principaux modules
  const data = await withSchool(B.id, async () => {
    const year = await db.academicYear.create({ data: { label: "2026-2027", startsOn: new Date("2026-09-01"), endsOn: new Date("2027-06-30"), current: true } });
    const term = await db.term.create({ data: { yearId: year.id, number: 1 } });
    const level = await db.level.findFirstOrThrow({ where: { code: "6e" } });
    const subject = await db.subject.findFirstOrThrow({ where: { name: "Français" } });
    const room = await db.room.create({ data: { code: "S1", type: "CLASSROOM", capacity: 40 } });
    const teacher = await db.teacher.create({ data: { matricule: "ENS0001", lastName: "B", firstName: "Prof", sex: "F" } });
    const classroom = await db.classroom.create({ data: { yearId: year.id, levelId: level.id, name: "6e A", roomId: room.id } });
    const cs = await db.classSubject.create({ data: { classroomId: classroom.id, subjectId: subject.id, teacherId: teacher.id } });
    const student = await db.student.create({ data: { matricule: "E1", lastName: "Secret", firstName: "B", sex: "M" } });
    const guardian = await db.guardian.create({ data: { name: "Parent B", phone: "0700000000" } });
    await db.studentGuardian.create({ data: { studentId: student.id, guardianId: guardian.id } });
    const enrollment = await db.enrollment.create({ data: { studentId: student.id, yearId: year.id, classroomId: classroom.id } });
    const evaluation = await db.evaluation.create({ data: { classSubjectId: cs.id, termId: term.id, kind: "DEVOIR", title: "D1" } });
    await db.grade.create({ data: { evaluationId: evaluation.id, enrollmentId: enrollment.id, score: 15 } });
    await db.charge.create({ data: { enrollmentId: enrollment.id, kind: "TUITION", label: "Scolarité", amount: 1000 } });
    await db.payment.create({ data: { receiptNo: "REC-1", enrollmentId: enrollment.id, kind: "TUITION", amount: 500, method: "CASH", cashierId: "x" } });
    await db.absence.create({ data: { enrollmentId: enrollment.id, kind: "ABSENCE", date: new Date(), recordedById: "x" } });
    const exam = await db.exam.create({ data: { yearId: year.id, termId: term.id, title: "Compo", kind: "COMPOSITION", classroomId: classroom.id, subjectId: subject.id, date: new Date(), durationMin: 60, createdById: "x" } });
    await db.examDocument.create({ data: { examId: exam.id, name: "sujet.pdf", storedName: `s-${run}.pdf`, ext: "pdf", size: 1, sha256: "0", uploadedById: "x" } });
    return { year, term, classroom, student, enrollment, teacher, room };
  });

  // A tente de lire / modifier / supprimer / compter chaque table de B
  const { Prisma } = require("@prisma/client");
  const models: string[] = Prisma.dmmf.datamodel.models.filter((m: any) => m.fields.some((f: any) => f.name === "schoolId") && !["Subscription", "SubscriptionPayment", "SubscriptionInvoice"].includes(m.name)).map((m: any) => m.name);
  let covered = 0;
  for (const name of models) {
    const m = lower(name);
    const rowsB: any[] = await p[m].findMany({ where: { schoolId: B.id }, take: 5 });
    if (rowsB.length) covered++;
    await withSchool(A.id, async () => {
      const seen: any[] = await d[m].findMany();
      check(`${name} : la liste de A ne contient rien de B`, seen.every((r) => r.schoolId === A.id));
      check(`${name} : filtrer sur l'établissement B ne donne rien`, (await d[m].count({ where: { schoolId: B.id } })) === 0 || (await d[m].findMany({ where: { schoolId: B.id } })).every((r: any) => r.schoolId === A.id));
      for (const r of rowsB.slice(0, 1)) {
        if (r.id) {
          check(`${name} : lecture par identifiant deviné`, (await d[m].findUnique({ where: { id: r.id } })) === null);
          check(`${name} : modification refusée`, await refused(() => d[m].update({ where: { id: r.id }, data: {} })));
          check(`${name} : suppression refusée`, await refused(() => d[m].delete({ where: { id: r.id } })));
          check(`${name} : suppression groupée sans effet`, (await d[m].deleteMany({ where: { id: r.id } })).count === 0);
        }
      }
    });
    const after = await p[m].count({ where: { schoolId: B.id } });
    check(`${name} : les données de B sont intactes`, after >= rowsB.length);
  }
  check(`au moins 18 tables de B contiennent des données (${covered})`, covered >= 18);

  await withSchool(A.id, async () => {
    check("A ne peut pas créer au nom de B", await refused(() => db.room.create({ data: { schoolId: B.id, code: "X", type: "LAB", capacity: 1 } })));
    check("A ne peut pas inscrire un élève de B", await refused(async () => {
      const y = await db.academicYear.create({ data: { label: "A-2026", startsOn: new Date(), endsOn: new Date() } });
      const l = await db.level.findFirstOrThrow({});
      const c = await db.classroom.create({ data: { yearId: y.id, levelId: l.id, name: "A1" } });
      await db.enrollment.create({ data: { studentId: data.student.id, yearId: y.id, classroomId: c.id } });
    }));
    check("A ne peut pas rattacher une classe à une salle de B", await refused(async () => {
      const y = await db.academicYear.findFirstOrThrow({}), l = await db.level.findFirstOrThrow({});
      await db.classroom.create({ data: { yearId: y.id, levelId: l.id, name: "A2", roomId: data.room.id } });
    }));
    check("A ne peut pas créer un super administrateur", await refused(() => db.user.create({ data: { email: `x-${run}@t.local`, name: "x", passwordHash: "x", role: "SUPER_ADMIN", schoolId: null } })));
    check("le même matricule est libre dans A", !(await refused(() => db.student.create({ data: { matricule: "E1", lastName: "A", firstName: "A", sex: "F" } }))));
    check("$transaction groupée : tout ou rien", await refused(() => db.$transaction([db.room.create({ data: { code: "TX", type: "LAB", capacity: 1 } }), db.room.create({ data: { code: "TX", type: "LAB", capacity: 1 } })])));
    check("$transaction groupée : rien n'a été écrit", (await db.room.count({ where: { code: "TX" } })) === 0);
  });

  // Sans extension Prisma : la base filtre seule (SQL brut avec le rôle de l'application)
  const raw = makeClient(process.env.DATABASE_URL);
  check("SQL brut sans établissement : aucune ligne", ((await raw.$queryRaw`SELECT * FROM "Student"`) as unknown[]).length === 0);
  const seenRaw = await raw.$transaction(async (tx) => { await tx.$executeRaw`SELECT set_config('app.school_id', ${A.id}, true)`; return tx.$queryRaw<{ schoolId: string }[]>`SELECT "schoolId" FROM "Student"`; });
  check("SQL brut dans A : uniquement A", seenRaw.length > 0 && seenRaw.every((r) => r.schoolId === A.id));
  check("rôle applicatif : sessions inaccessibles", await refused(() => raw.session.count()));
  check("rôle applicatif : abonnement non modifiable", await refused(() => raw.subscription.updateMany({ data: { graceDays: 90 } })));
  // Structure : aucune table d'établissement sans RLS ni rattachement contrôlé (protège aussi des futures migrations)
  const rls = await platform.$queryRaw<{ t: string }[]>`SELECT c.relname::text AS t FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'schoolId'
    WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND (NOT c.relrowsecurity OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid))`;
  check("RLS active sur toutes les tables ayant schoolId : " + rls.map((r) => r.t).join(), rls.length === 0);
  const [{ n }] = await platform.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_constraint WHERE conname LIKE '%_tenant_fkey'`;
  check("56 clés étrangères composites présentes", n === 56);
  await raw.$disconnect();

  // Connexion : limites par IP et par compte
  const email = `a-${run}@test.local`, ip1 = `ip1-${run}`, ip2 = `ip2-${run}`;
  for (let i = 0; i < LIMITS.pair; i++) await checkCredentials(email, "faux", ip1);
  check("IP bloquée après 5 échecs", (await checkCredentials(email, "Motdepasse-Test1", ip1)) === null);
  check("le vrai utilisateur n'est pas bloqué depuis une autre IP", (await checkCredentials(email, "Motdepasse-Test1", ip2)) !== null);
  const bcryptHash = await require("bcryptjs").hash("Ancien-Motdepasse1", 10);
  await platform.user.update({ where: { email }, data: { passwordHash: bcryptHash } });
  const u = await checkCredentials(email, "Ancien-Motdepasse1", ip2);
  check("ancien bcrypt accepté puis re-haché en Argon2id", !!u && u.passwordHash.startsWith("$argon2id$"));

  // Abonnements et paiements
  const pay = await requestPayment(platform, A.id, plan.id, 3);
  check("montant calculé côté serveur", pay.amount === plan.priceMonthly * 3);
  check("montant falsifié refusé", (await confirmPayment(platform, { reference: pay.reference, amount: 1, eventId: `e0-${run}` })) === "amount_mismatch");
  const both = await Promise.allSettled([1, 2].map((i) => confirmPayment(platform, { reference: pay.reference, amount: pay.amount, eventId: `e${i}-${run}` })));
  check("notification rejouée : une seule confirmation", both.filter((r) => r.status === "fulfilled" && r.value === "confirmed").length === 1);
  check("une seule facture", (await platform.subscriptionInvoice.count({ where: { paymentId: pay.id } })) === 1);
  const sub = await platform.subscription.findUniqueOrThrow({ where: { schoolId: A.id } });
  check("abonnement activé pour 3 mois", sub.status === "ACTIVE" && sub.currentPeriodEnd.getTime() > Date.now() + 85 * 86_400_000);
  const end = new Date("2026-01-10");
  const st = (day: string, status = "ACTIVE") => subscriptionState({ status }, { status: "ACTIVE", currentPeriodEnd: end, graceDays: 7 }, new Date(day));
  check("états : actif, grâce, expiré", st("2026-01-09") === "active" && st("2026-01-15") === "grace" && st("2026-01-18") === "expired");
  check("suspension prioritaire", st("2026-01-01", "SUSPENDED") === "suspended");
  const secret = "s".repeat(32), ts = String(Math.floor(Date.now() / 1000)), sig = signWebhook("{}", ts, secret);
  check("webhook : signature valide seulement", verifyWebhook("{}", ts, sig, secret) && !verifyWebhook("{ }", ts, sig, secret) && !verifyWebhook("{}", ts, sig, secret, Date.now() + 600_000));

  // Permissions
  check("SUPER_ADMIN n'a aucun droit dans les modules d'un établissement", Object.keys(PERMS).every((r) => (["read", "create", "update", "delete"] as const).every((a) => !can("SUPER_ADMIN", r as keyof typeof PERMS, a))));
  check("parents et élèves ne créent ni ne modifient rien", Object.keys(PERMS).every((r) => (["PARENT", "STUDENT"] as const).every((role) => (["create", "update", "delete", "validate"] as const).every((a) => !can(role, r as keyof typeof PERMS, a)))));
  check("forfait Starter sans finances", !hasFeature(PLANS[0].features, "finance") && hasFeature(PLANS[0].features, "students"));

  console.log(failed ? `${failed} échec(s), ${passed} réussite(s)` : `Tous les tests passent (${passed} vérifications)`);
  await platform.$disconnect();
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
