import Link from "next/link";
import { notFound } from "next/navigation";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/money";
import PrintButton from "@/components/PrintButton";

type Line = { label: string; kind: string; amount: number };
export default async function InvoicePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await authorize("finance", "read");
  const inv = await db.invoice.findFirst({ where: { id: params.id, enrollment: enrollmentScope(user) }, include: { enrollment: { include: { student: { include: { guardians: { include: { guardian: true }, take: 1 } } }, classroom: true, year: true } } } });
  if (!inv) notFound();
  const e = inv.enrollment, lines = inv.lines as unknown as Line[], g = e.student.guardians[0]?.guardian, school = await db.setting.findFirst({ where: { key: "school.name" } });
  return (
    <article className="max-w-2xl">
      <div className="mb-3 flex items-center justify-between print:hidden"><Link className="text-sm underline" href={`/finances/eleve/${inv.enrollmentId}`}>← Situation de l’élève</Link>{can(user.role, "finance", "print") && <PrintButton label="Imprimer la facture" />}</div>
      <div className="rounded-lg border bg-white p-6">
        <header className="mb-4 flex justify-between border-b-2 pb-2"><div><div className="text-lg font-bold">{school?.value ?? "Établissement"}</div><div className="text-sm text-slate-600">Année scolaire {e.year.label}</div></div><div className="text-right"><div className="text-xl font-bold">FACTURE {inv.number}</div><div className="text-sm">Émise le {inv.issuedAt.toLocaleDateString("fr-FR")}</div></div></header>
        <p className="mb-3 text-sm"><b>Élève :</b> {e.student.lastName} {e.student.firstName} ({e.student.matricule}) · {e.classroom.name}<br />{g && <><b>Parent / tuteur :</b> {g.name} · {g.phone}</>}</p>
        <table className="w-full text-sm"><thead className="text-left"><tr className="border-b"><th className="py-1">Désignation</th><th className="text-right">Montant</th></tr></thead><tbody>{lines.map((l, i) => <tr key={i} className="border-b"><td className="py-1">{l.label}</td><td className="text-right">{l.amount < 0 ? "− " : ""}{fcfa(Math.abs(l.amount))}</td></tr>)}
          <tr className="font-bold"><td className="py-2">Total à payer</td><td className="text-right">{fcfa(inv.total)}</td></tr></tbody></table>
        <p className="mt-4 text-xs text-slate-500">Cette facture est un instantané des frais et remises à la date d’émission. Les paiements reçus sont justifiés par les reçus numérotés.</p>
      </div>
    </article>
  );
}
