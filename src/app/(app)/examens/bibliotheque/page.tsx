import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { KIND_LABEL, STATUS_LABEL, displayStatus } from "@/lib/exams";
import { examWhere } from "@/lib/examAccess";
import Err from "@/components/Err";
import LibraryTable from "@/components/LibraryTable";

type SP = { q?: string; year?: string; classroom?: string; subject?: string; kind?: string; archived?: string; error?: string };
export default async function Library(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const user = await authorize("examDocs", "read");
  if (user.role === "PARENT" || user.role === "STUDENT") return <p className="rounded bg-slate-100 p-4 text-sm">Les sujets publiés par l’établissement sont accessibles depuis la fiche de chaque épreuve du calendrier.</p>;
  const [years, subjects, scope] = await Promise.all([db.academicYear.findMany({ orderBy: { startsOn: "desc" } }), db.subject.findMany({ orderBy: { name: "asc" } }), examWhere(user)]);
  const year = years.find((y) => y.id === sp.year) ?? years.find((y) => y.current) ?? years[0];
  const classrooms = year ? await db.classroom.findMany({ where: { yearId: year.id }, orderBy: { name: "asc" } }) : [];
  const where: Prisma.ExamWhereInput = { AND: [scope, ...(year ? [{ yearId: year.id }] : []), ...(sp.classroom ? [{ classroomId: sp.classroom }] : []), ...(sp.subject ? [{ subjectId: sp.subject }] : []), ...(sp.kind ? [{ kind: sp.kind as "COMPOSITION" }] : []), sp.archived ? { status: "ARCHIVED" as const } : { status: { not: "ARCHIVED" as const } }, ...(sp.q ? [{ OR: [{ title: { contains: sp.q, mode: "insensitive" as const } }, { documents: { some: { name: { contains: sp.q, mode: "insensitive" as const } } } }] }] : [])] };
  const exams = await db.exam.findMany({ where, include: { classroom: true, subject: true, year: true, documents: { orderBy: { name: "asc" } } }, orderBy: { date: "desc" }, take: 200 });
  const rows = exams.flatMap((e) => e.documents.map((d) => ({ id: d.id, examId: e.id, title: e.title, classroom: e.classroom.name, subject: e.subject.name, kind: KIND_LABEL[e.kind], date: e.date.toLocaleDateString("fr-FR"), status: STATUS_LABEL[displayStatus(e)], name: d.name, ext: d.ext, size: d.size > 1048576 ? (d.size / 1048576).toFixed(1) + " Mo" : Math.ceil(d.size / 1024) + " Ko", year: e.year.label })));
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Bibliothèque des sujets</h1>
      <p className="mb-3 text-sm text-slate-500">{rows.length} document(s). Chaque consultation et chaque téléchargement sont enregistrés avec l’identité de l’utilisateur. <Link className="underline" href="/examens">Retour au calendrier</Link></p>
      <Err msg={sp.error} />
      <form className="mb-4 flex flex-wrap gap-2 text-sm"><input name="q" defaultValue={sp.q} placeholder="Rechercher un sujet ou un fichier" className="rounded border p-2" />
        <select name="year" defaultValue={year?.id} className="rounded border p-2">{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select>
        <select name="classroom" defaultValue={sp.classroom ?? ""} className="rounded border p-2"><option value="">Toutes les classes</option>{classrooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select name="subject" defaultValue={sp.subject ?? ""} className="rounded border p-2"><option value="">Toutes les matières</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select name="kind" defaultValue={sp.kind ?? ""} className="rounded border p-2"><option value="">Tous les types</option>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="flex items-center gap-1"><input type="checkbox" name="archived" value="1" defaultChecked={!!sp.archived} /> Archives</label><button className="rounded border px-3">Filtrer</button></form>
      <LibraryTable rows={rows} canExport={can(user.role, "examDocs", "export")} />
    </>
  );
}
