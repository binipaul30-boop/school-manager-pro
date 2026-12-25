import { redirect } from "next/navigation";
import { allowed, authorize, enrollmentScope } from "@/lib/auth";
import { db } from "@/lib/db";
import { balanceOf } from "@/lib/fees";

const day = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });

export default async function MySpace() {
  const u = await authorize("dashboard", "read");
  if (u.role !== "PARENT" && u.role !== "STUDENT") redirect("/");
  const [marks, absences, money, agenda] = await Promise.all((["reports", "absences", "finance", "agenda"] as const).map((r) => allowed(u, r, "read")));
  // enrollmentScope limite aux enfants du parent, ou à l'élève lui-même.
  const list = await db.enrollment.findMany({ where: { ...enrollmentScope(u), year: { current: true } }, include: { student: true, classroom: true } });
  const children = await Promise.all(list.map(async (e) => {
    // Seuls les trimestres verrouillés sont publiés aux familles.
    const locked = marks ? (await db.gradeLock.findMany({ where: { classroomId: e.classroomId }, select: { termId: true } })).map((l) => l.termId) : [];
    return {
      e,
      reports: locked.length ? await db.termReport.findMany({ where: { enrollmentId: e.id, termId: { in: locked } }, include: { term: true }, orderBy: { term: { number: "asc" } } }) : [],
      absences: absences ? await db.absence.findMany({ where: { enrollmentId: e.id, voidedAt: null }, orderBy: { date: "desc" }, take: 5 }) : [],
      balance: money ? await balanceOf(db, e.id) : null,
    };
  }));
  const events = agenda ? await db.event.findMany({ where: { date: { gte: new Date(Date.now() - 864e5) } }, orderBy: { date: "asc" }, take: 5 }) : [];
  const KIND = { ABSENCE: "Absence", LATE: "Retard", SANCTION: "Sanction", WARNING: "Avertissement", DISTINCTION: "Distinction" };
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold text-navy-800">Mon espace</h1>
      {!children.length && <p>Aucune inscription pour l’année en cours.</p>}
      {children.map(({ e, reports, absences: abs, balance }) => (
        <section key={e.id} className="space-y-2 rounded-lg border bg-white p-4 text-sm">
          <h2 className="text-lg font-semibold">{e.student.lastName} {e.student.firstName} · {e.classroom.name}</h2>
          {reports.map((r) => <p key={r.id}><a className="underline" href={`/bulletins/${e.id}?term=${r.term.number}`}>Trimestre {r.term.number}</a> : moyenne {r.average?.toString() ?? "—"} · rang {r.rank ?? "—"}</p>)}
          {marks && !reports.length && <p className="text-slate-500">Aucun bulletin publié.</p>}
          {abs.map((a) => <p key={a.id}>{day(a.date)} · {KIND[a.kind]}{a.justified ? " (justifié)" : ""}</p>)}
          {balance !== null && <p>Reste à payer : <b>{balance.toLocaleString("fr-FR")} FCFA</b></p>}
        </section>
      ))}
      {events.length > 0 && <section><h2 className="font-semibold">À venir</h2>{events.map((v) => <p key={v.id} className="text-sm">{day(v.date)} · {v.title} — {v.details}</p>)}</section>}
    </div>
  );
}
