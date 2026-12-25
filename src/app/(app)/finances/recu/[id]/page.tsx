import Link from "next/link";
import { notFound } from "next/navigation";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { enrollmentLedger } from "@/lib/finance";
import { amountInWords, fcfa } from "@/lib/money";
import PrintButton from "@/components/PrintButton";

const KIND: Record<string, string> = { REGISTRATION: "Frais d'inscription", TUITION: "Frais de scolarité", CANTEEN: "Cantine", TRANSPORT: "Transport", OTHER: "Autres frais" };
const METHOD: Record<string, string> = { CASH: "Espèces", TRANSFER: "Virement", MOBILE_MONEY: "Mobile money", CHEQUE: "Chèque" };
export default async function Receipt(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await authorize("finance", "read");
  const p = await db.payment.findFirst({ where: { id: params.id, enrollment: enrollmentScope(user) }, include: { enrollment: { include: { student: true, classroom: true, year: true } } } });
  if (!p) notFound();
  const [cashier, L, school] = await Promise.all([db.user.findUnique({ where: { id: p.cashierId }, select: { name: true } }), enrollmentLedger(db, p.enrollmentId), db.setting.findFirst({ where: { key: "school.name" } })]);
  const words = amountInWords(p.amount), e = p.enrollment;
  return (
    <article className="max-w-xl">
      <div className="mb-3 flex items-center justify-between print:hidden"><Link className="text-sm underline" href={`/finances/eleve/${p.enrollmentId}`}>← Situation de l’élève</Link>{can(user.role, "finance", "print") && <PrintButton label="Imprimer le reçu" />}</div>
      <div className="relative rounded-lg border bg-white p-6">
        {p.voidedAt && <div className="pointer-events-none absolute inset-0 grid place-items-center"><span className="-rotate-12 rounded border-4 border-red-600 px-4 py-2 text-4xl font-black text-red-600 opacity-60">ANNULÉ</span></div>}
        <header className="mb-4 border-b-2 pb-2 text-center"><div className="text-lg font-bold">{school?.value ?? "Établissement"}</div><div className="text-sm text-slate-600">Année scolaire {e.year.label}</div><div className="mt-2 text-xl font-bold">REÇU N° {p.receiptNo}</div></header>
        <table className="w-full text-sm"><tbody>
          {[["Date", p.paidAt.toLocaleDateString("fr-FR", { timeZone: "UTC" })], ["Reçu de", `${e.student.lastName} ${e.student.firstName} (${e.student.matricule})`], ["Classe", e.classroom.name], ["Objet", KIND[p.kind]], ["Mode de paiement", METHOD[p.method]], ["Montant", fcfa(p.amount)]].map(([l, v]) => <tr key={l} className="border-b"><th className="w-1/3 py-1.5 text-left font-medium text-slate-600">{l}</th><td className={l === "Montant" ? "text-lg font-bold" : ""}>{v}</td></tr>)}</tbody></table>
        <p className="mt-3 text-sm">Arrêté le présent reçu à la somme de <b>{words.charAt(0).toUpperCase() + words.slice(1)} francs CFA</b>.</p>
        <p className="mt-2 text-sm text-slate-600">Reste à payer à ce jour : <b>{fcfa(Math.max(0, L.remaining))}</b></p>
        {p.voidedAt && <p className="mt-2 text-sm text-red-700">Annulé le {p.voidedAt.toLocaleDateString("fr-FR")} : {p.voidReason}</p>}
        <div className="mt-8 flex justify-between text-sm"><div>Le parent ou tuteur<div className="mt-10 border-t pt-1">&nbsp;</div></div><div>Le caissier : {cashier?.name ?? ""}<div className="mt-10 border-t pt-1">(signature et cachet)</div></div></div>
      </div>
    </article>
  );
}
