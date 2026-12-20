import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";

const PAGE = 50;
export default async function Audit(
  props: { searchParams: Promise<{ action?: string; entity?: string; q?: string; page?: string }> }
) {
  const sp = await props.searchParams;
  await authorize("audit", "read");
  const where: Prisma.AuditLogWhereInput = {
    ...(sp.action ? { action: sp.action } : {}), ...(sp.entity ? { entity: sp.entity } : {}),
    ...(sp.q ? { user: { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { email: { contains: sp.q, mode: "insensitive" } }] } } : {}),
  };
  const page = Math.max(1, Number(sp.page) || 1);
  const [rows, total, actions, entities] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: { name: true, email: true } } } }),
    db.auditLog.count({ where }),
    db.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    db.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, where: { entity: { not: null } }, orderBy: { entity: "asc" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => new URLSearchParams({ ...(sp.action ? { action: sp.action } : {}), ...(sp.entity ? { entity: sp.entity } : {}), ...(sp.q ? { q: sp.q } : {}), page: String(p) }).toString();
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Journal d’audit</h1>
      <p className="mb-3 text-sm text-slate-500">{total} événement(s). Le journal est en lecture seule : aucune ligne ne peut être modifiée ni supprimée depuis l’application.</p>
      <form className="mb-3 flex flex-wrap gap-2 text-sm"><input name="q" defaultValue={sp.q} placeholder="Utilisateur" className="rounded border p-2" />
        <select name="action" defaultValue={sp.action ?? ""} className="rounded border p-2"><option value="">Toutes les actions</option>{actions.map((a) => <option key={a.action}>{a.action}</option>)}</select>
        <select name="entity" defaultValue={sp.entity ?? ""} className="rounded border p-2"><option value="">Toutes les entités</option>{entities.map((e) => <option key={e.entity}>{e.entity}</option>)}</select><button className="rounded border px-3">Filtrer</button></form>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Date</th><th>Utilisateur</th><th>Action</th><th>Entité</th><th>Détail</th></tr></thead><tbody>
        {rows.map((r) => (<tr key={r.id} className="border-t align-top"><td className="p-3 whitespace-nowrap">{r.createdAt.toLocaleString("fr-FR")}</td><td>{r.user ? r.user.name : "—"}</td><td>{r.action}</td><td>{r.entity ?? ""}</td>
          <td>{(r.before || r.after) ? <details><summary className="cursor-pointer underline">Voir</summary><pre className="max-w-md overflow-x-auto text-xs">{JSON.stringify({ avant: r.before, après: r.after }, null, 1)}</pre></details> : ""}</td></tr>))}
        {!rows.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucun événement.</td></tr>}</tbody></table></div>
      <div className="mt-3 flex items-center gap-3 text-sm">{page > 1 && <Link href={`/audit?${qs(page - 1)}`} className="underline">Précédent</Link>}<span>Page {page} / {pages}</span>{page < pages && <Link href={`/audit?${qs(page + 1)}`} className="underline">Suivant</Link>}</div>
    </>
  );
}
