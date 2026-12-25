import Link from "next/link";
import { notFound } from "next/navigation";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { enrollmentLedger } from "@/lib/finance";
import { fcfa, installmentStatus } from "@/lib/money";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";
import PrintButton from "@/components/PrintButton";
import ConfirmButton from "@/components/ConfirmButton";
import { addDiscount, issueInvoice, planInstallments, recordPayment, voidDiscount, voidPayment } from "../../actions";

const KIND: Record<string, string> = { REGISTRATION: "Inscription", TUITION: "Scolarité", CANTEEN: "Cantine", TRANSPORT: "Transport", OTHER: "Autres" };
const METHOD: Record<string, string> = { CASH: "Espèces", TRANSFER: "Virement", MOBILE_MONEY: "Mobile money", CHEQUE: "Chèque" };
const ST: Record<string, string> = { PAID: "Soldée", PARTIAL: "Partielle", LATE: "En retard", UPCOMING: "À venir" };
const c = "mt-1 w-full rounded border p-2 text-sm", fd = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });
const Void = ({ action, id, label }: { action: (fd: FormData) => Promise<void>; id: string; label: string }) => (
  <form action={action} className="flex gap-1"><input type="hidden" name="id" value={id} /><input name="reason" required minLength={5} placeholder="Motif" className="w-28 rounded border p-1 text-xs" /><ConfirmButton message="Confirmer ? L'opération restera visible et tracée." className="rounded border border-red-300 px-2 text-xs text-red-700">{label}</ConfirmButton></form>);

export default async function Statement(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await authorize("finance", "read");
  const en = await db.enrollment.findFirst({ where: { id: params.id, status: "ENROLLED", ...enrollmentScope(user) }, include: { student: { include: { guardians: { include: { guardian: true }, take: 1 } } }, classroom: true, year: true, invoices: { orderBy: { issuedAt: "desc" } } } });
  if (!en) notFound();
  const L = await enrollmentLedger(db, en.id), today = new Date();
  const insts = installmentStatus(L.installments, L.paid, today);
  const open = Object.entries(L.remainingByKind).filter(([, v]) => v > 0), money = can(user.role, "finance", "create"), validate = can(user.role, "finance", "validate");
  const cashier = new Map((await db.user.findMany({ where: { id: { in: [...new Set(L.payments.map((p) => p.cashierId))] } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  return (
    <article className="max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden"><h1 className="text-2xl font-bold text-navy-800">Situation financière</h1>{can(user.role, "finance", "print") && <PrintButton label="Imprimer" />}</div>
      <Err msg={searchParams.error} />
      <div className="rounded-lg border bg-white p-5">
        <header className="mb-3 border-b pb-2"><div className="text-lg font-bold">{en.student.lastName} {en.student.firstName}</div><div className="text-sm text-slate-600">Matricule {en.student.matricule} · {en.classroom.name} · année {en.year.label}</div></header>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Total dû", fcfa(L.due)], ["Remises", fcfa(L.discount)], ["Payé", fcfa(L.paid)], ["Reste à payer", fcfa(L.remaining)]].map(([l, v]) => <div key={l} className="rounded border p-3"><div className="text-lg font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
        <h2 className="mb-1 font-semibold">Frais</h2>
        <table className="mb-4 w-full text-sm"><tbody>{L.charges.map((x) => <tr key={x.id} className="border-t"><td className="py-1">{x.label}</td><td className="text-slate-500">{KIND[x.kind]}</td><td className="text-right">{fcfa(x.amount)}</td></tr>)}
          {L.discounts.map((d) => <tr key={d.id} className="border-t"><td className="py-1">Remise : {d.reason}{d.voidedAt && <span className="ml-2 rounded bg-slate-100 px-1 text-xs">ANNULÉE : {d.voidReason}</span>}</td><td /><td className={`text-right ${d.voidedAt ? "line-through text-slate-400" : ""}`}>− {fcfa(d.amount)}{validate && !d.voidedAt && <div className="print:hidden"><Void action={voidDiscount} id={d.id} label="Annuler" /></div>}</td></tr>)}
          {!L.charges.length && <tr><td className="py-2 text-slate-500">Aucun frais : l’inscription n’a pas encore généré de frais (barème vide ?).</td></tr>}</tbody></table>
        {!!insts.length && (<><h2 className="mb-1 font-semibold">Échéancier</h2><table className="mb-4 w-full text-sm"><tbody>{insts.map((i, k) => <tr key={k} className="border-t"><td className="py-1">Tranche {k + 1}</td><td>{fd(i.dueOn)}</td><td>{fcfa(i.amount)}</td><td className={i.state === "LATE" ? "font-medium text-red-700" : ""}>{ST[i.state]}{i.state === "PARTIAL" || i.state === "LATE" ? ` (${fcfa(i.paidPart)} payés)` : ""}</td></tr>)}</tbody></table></>)}
        <h2 className="mb-1 font-semibold">Paiements</h2>
        <table className="w-full text-sm"><tbody>{L.payments.map((p) => <tr key={p.id} className={`border-t ${p.voidedAt ? "text-slate-400" : ""}`}><td className="py-1">{fd(p.paidAt)}</td><td><Link className="underline" href={`/finances/recu/${p.id}`}>{p.receiptNo}</Link></td><td>{KIND[p.kind]} · {METHOD[p.method]}</td><td className={p.voidedAt ? "line-through" : ""}>{fcfa(p.amount)}</td><td className="text-xs">{p.voidedAt ? `ANNULÉ : ${p.voidReason}` : cashier.get(p.cashierId) ?? ""}</td>
          <td className="print:hidden">{validate && !p.voidedAt && <Void action={voidPayment} id={p.id} label="Annuler" />}</td></tr>)}
          {!L.payments.length && <tr><td className="py-2 text-slate-500">Aucun paiement.</td></tr>}</tbody></table>
      </div>

      {money && (
        <div className="mt-5 grid gap-4 print:hidden sm:grid-cols-2">
          {!!open.length && (<form action={recordPayment} className="rounded-lg border bg-white p-4"><input type="hidden" name="enrollmentId" value={en.id} /><h2 className="mb-2 font-semibold">Enregistrer un paiement</h2>
            <label className="block text-sm">Type de frais<select name="kind" className={c}>{open.map(([k, v]) => <option key={k} value={k}>{KIND[k]} (reste {fcfa(v)})</option>)}</select></label>
            <label className="mt-2 block text-sm">Montant (FCFA)<input name="amount" type="number" min="1" step="1" required className={c} /></label>
            <label className="mt-2 block text-sm">Mode<select name="method" className={c}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="mt-2 block text-sm">Date (vide = maintenant)<input name="paidOn" type="date" className={c} /></label>
            <div className="mt-3"><SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Encaisser et éditer le reçu</SubmitOnce></div></form>)}
          {validate && L.tuition > 0 && (<form action={addDiscount} className="rounded-lg border bg-white p-4"><input type="hidden" name="enrollmentId" value={en.id} /><h2 className="mb-2 font-semibold">Remise ou exonération</h2>
            <div className="grid grid-cols-2 gap-2"><label className="text-sm">Type<select name="type" className={c}><option value="PERCENT">Pourcentage</option><option value="AMOUNT">Montant (FCFA)</option></select></label><label className="text-sm">Valeur<input name="value" type="number" min="0" step="any" required className={c} /></label></div>
            <label className="mt-2 block text-sm">Motif (frère/sœur, bourse, décision…)<input name="reason" required minLength={5} className={c} /></label><p className="mt-1 text-xs text-slate-500">Au-delà de 50 % de la scolarité : chef d’établissement ou administrateur.</p>
            <div className="mt-3"><SubmitOnce className="rounded border px-4 py-2">Appliquer</SubmitOnce></div></form>)}
          {can(user.role, "finance", "update") && L.remaining > 0 && (<form action={planInstallments} className="rounded-lg border bg-white p-4"><input type="hidden" name="enrollmentId" value={en.id} /><h2 className="mb-2 font-semibold">Échéancier ({insts.length ? "remplace l’actuel" : "nouveau"})</h2>
            <div className="grid grid-cols-2 gap-2"><label className="text-sm">Tranches<select name="n" defaultValue="3" className={c}>{[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n}>{n}</option>)}</select></label><label className="text-sm">1re échéance<input name="firstDue" type="date" required className={c} /></label></div>
            <p className="mt-1 text-xs text-slate-500">Répartit le reste dû ({fcfa(L.remaining)}) en tranches mensuelles.</p><div className="mt-3"><SubmitOnce className="rounded border px-4 py-2">Générer</SubmitOnce></div></form>)}
          <form action={issueInvoice} className="rounded-lg border bg-white p-4"><input type="hidden" name="enrollmentId" value={en.id} /><h2 className="mb-2 font-semibold">Facture</h2>
            {en.invoices.map((i) => <div key={i.id} className="text-sm"><Link className="underline" href={`/finances/facture/${i.id}`}>{i.number}</Link> · {fd(i.issuedAt)} · {fcfa(i.total)}</div>)}
            <p className="mt-1 text-xs text-slate-500">Une facture est un instantané numéroté : elle ne change plus après émission.</p><div className="mt-3"><SubmitOnce className="rounded border px-4 py-2">Émettre une facture</SubmitOnce></div></form>
        </div>)}
    </article>
  );
}
