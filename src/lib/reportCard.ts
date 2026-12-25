import "server-only";
import { db } from "./db";
import { generalAverage, ranks, subjectAverage, stats, type G, type Rules } from "./grades";

export type ClassReport = Awaited<ReturnType<typeof classReport>>;

/** Calcule, pour une classe et un trimestre : moyennes par matière, moyenne générale, rangs et statistiques. */
export async function classReport(classroomId: string, termId: string, rules: Rules) {
  const [classroom, enrollments, subjects, evals] = await Promise.all([
    db.classroom.findUniqueOrThrow({ where: { id: classroomId }, include: { level: true } }),
    db.enrollment.findMany({ where: { classroomId, status: "ENROLLED", student: { deletedAt: null } }, include: { student: true }, orderBy: { student: { lastName: "asc" } } }),
    db.classSubject.findMany({ where: { classroomId }, include: { subject: true, teacher: true }, orderBy: { subject: { name: "asc" } } }),
    db.evaluation.findMany({ where: { termId, classSubject: { classroomId } }, include: { grades: true } }),
  ]);
  const evBy = new Map<string, typeof evals>();
  for (const e of evals) evBy.set(e.classSubjectId, [...(evBy.get(e.classSubjectId) ?? []), e]);
  const gOf = (enrId: string, list: typeof evals) => new Map<string, G>(list.flatMap((e) => { const g = e.grades.find((x) => x.enrollmentId === enrId); return g ? [[e.id, { score: g.score === null ? null : Number(g.score), absent: g.absent }] as [string, G]] : []; }));
  const per = enrollments.map((en) => {
    const subs = new Map(subjects.map((s) => { const list = evBy.get(s.id) ?? []; return [s.id, subjectAverage(list.map((e) => ({ id: e.id, coef: e.coef, max: e.maxScore })), gOf(en.id, list), rules)] as const; }));
    return { en, subs, general: generalAverage(subjects.map((s) => ({ avg: subs.get(s.id) ?? null, coef: s.coef }))) };
  });
  const rk = ranks(per.map((p) => ({ id: p.en.id, value: p.general })), rules.rank);
  const subjRank = new Map(subjects.map((s) => [s.id, ranks(per.map((p) => ({ id: p.en.id, value: p.subs.get(s.id) ?? null })), rules.rank)]));
  return {
    classroom, subjects,
    rows: per.map((p) => ({ enrollmentId: p.en.id, student: p.en.student, matricule: p.en.student.matricule, name: `${p.en.student.lastName} ${p.en.student.firstName}`, sex: p.en.student.sex, subs: p.subs, subRank: (id: string) => subjRank.get(id)!.get(p.en.id) ?? null, general: p.general, rank: rk.get(p.en.id) ?? null })),
    classStats: stats(per.map((p) => p.general).filter((x): x is number => x !== null)),
    subjectStats: new Map(subjects.map((s) => [s.id, stats(per.map((p) => p.subs.get(s.id) ?? null).filter((x): x is number => x !== null))])),
  };
}

/** Moyenne annuelle : moyenne des moyennes générales des trimestres notés. */
export async function annualRows(classroomId: string, terms: { id: string }[], rules: Rules) {
  const reps = await Promise.all(terms.map((t) => classReport(classroomId, t.id, rules)));
  const ids = reps[0].rows.map((r) => r.enrollmentId);
  const annual = ids.map((id) => { const v = reps.map((r) => r.rows.find((x) => x.enrollmentId === id)?.general ?? null); const n = v.filter((x): x is number => x !== null); return { id, terms: v, avg: n.length ? n.reduce((a, b) => a + b, 0) / n.length : null }; });
  const rk = ranks(annual.map((a) => ({ id: a.id, value: a.avg })), rules.rank);
  return { reps, annual: annual.map((a) => ({ ...a, rank: rk.get(a.id) ?? null })) };
}
