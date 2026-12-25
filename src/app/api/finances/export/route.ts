import { NextResponse, type NextRequest } from "next/server";
import { allowed, audit, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cell } from "@/lib/csv";
import { installmentStatus, ledger } from "@/lib/money";

const csv = (head: string[], rows: unknown[][]) => "\ufeff" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
const day = (s: string | null, d: Date) => { const x = s ? new Date(s + "T00:00:00Z") : d; return isNaN(x.getTime()) ? d : x; };
export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !await allowed(u, "finance", "export")) return new NextResponse("Forbidden", { status: 403 });
  const p = req.nextUrl.searchParams, type = p.get("type"), headers = (n: string) => ({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${n}"`, "Cache-Control": "private, no-store" });
  if (type === "debtors") {
    const year = await db.academicYear.findFirst({ where: { current: true } });
    if (!year) return new NextResponse("Aucune année courante", { status: 409 });
    const ens = await db.enrollment.findMany({ where: { yearId: year.id, status: "ENROLLED", student: { deletedAt: null }, ...(p.get("classroom") ? { classroomId: p.get("classroom")! } : {}) }, include: { student: { include: { guardians: { include: { guardian: true }, take: 1 } } }, classroom: true, charges: true, discounts: { where: { voidedAt: null } }, payments: { where: { voidedAt: null } }, installments: true } });
    const rows = ens.map((e) => { const L = ledger(e.charges, e.discounts, e.payments); return { e, L, late: installmentStatus(e.installments, L.paid, new Date()).filter((s) => s.state === "LATE").length }; }).filter((r) => r.L.remaining > 0).sort((a, b) => b.L.remaining - a.L.remaining);
    await audit({ userId: u.id, action: "EXPORT", entity: "Finance", after: { type, rows: rows.length } });
    return new NextResponse(csv(["Matricule", "Nom", "Prénoms", "Classe", "Dû", "Payé", "Reste", "Tranches en retard", "Parent", "Contact parent"], rows.map((r) => [r.e.student.matricule, r.e.student.lastName, r.e.student.firstName, r.e.classroom.name, r.L.due, r.L.paid, r.L.remaining, r.late, r.e.student.guardians[0]?.guardian.name, r.e.student.guardians[0]?.guardian.phone])), { headers: headers(`impayes-${year.label}.csv`) });
  }
  if (type === "journal") {
    const from = day(p.get("from"), new Date(0)), to = day(p.get("to"), new Date()), end = new Date(to.getTime() + 864e5), m = p.get("method");
    const mw = m && ["CASH", "TRANSFER", "MOBILE_MONEY", "CHEQUE"].includes(m) ? { method: m as "CASH" } : {};
    const [pays, exps] = await Promise.all([db.payment.findMany({ where: { paidAt: { gte: from, lt: end }, ...mw }, include: { enrollment: { include: { student: true } } } }), db.expense.findMany({ where: { spentOn: { gte: from, lt: end }, ...mw } })]);
    const rows = [...pays.map((x) => ({ at: x.paidAt, r: [x.paidAt.toISOString().slice(0, 10), x.receiptNo, `${x.enrollment.student.lastName} ${x.enrollment.student.firstName}`, x.method, x.amount, "", x.voidedAt ? "ANNULÉ : " + x.voidReason : ""] })), ...exps.map((x) => ({ at: x.spentOn, r: [x.spentOn.toISOString().slice(0, 10), "Dépense", `${x.label} (${x.category})`, x.method, "", x.amount, x.voidedAt ? "ANNULÉE : " + x.voidReason : ""] }))].sort((a, b) => a.at.getTime() - b.at.getTime());
    await audit({ userId: u.id, action: "EXPORT", entity: "Finance", after: { type, rows: rows.length } });
    return new NextResponse(csv(["Date", "Référence", "Libellé", "Mode", "Entrée", "Sortie", "Statut"], rows.map((x) => x.r)), { headers: headers(`journal-caisse-${from.toISOString().slice(0, 10)}_${to.toISOString().slice(0, 10)}.csv`) });
  }
  return new NextResponse("Type d'export inconnu", { status: 400 });
}
