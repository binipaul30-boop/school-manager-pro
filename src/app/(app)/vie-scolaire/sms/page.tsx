import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import Err from "@/components/Err";
import { setSmsStatus } from "../actions";

const ST: Record<string, string> = { PENDING: "En attente", SENT: "Envoyé", FAILED: "Échec" };
export default async function Sms(props: { searchParams: Promise<{ all?: string; error?: string }> }) {
  const sp = await props.searchParams;
  await authorize("absences", "update");
  const [rows, pending] = await Promise.all([db.smsOutbox.findMany({ where: sp.all ? {} : { status: "PENDING" }, orderBy: { createdAt: sp.all ? "desc" : "asc" }, take: 200 }), db.smsOutbox.count({ where: { status: "PENDING" } })]);
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/vie-scolaire" className="underline">← Vie scolaire</Link></p>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">File des SMS aux parents</h1>
      <p className="mb-3 max-w-3xl rounded bg-amber-50 p-3 text-sm">Aucun fournisseur de SMS n’est branché : les messages ne partent pas tout seuls. Envoyez-les depuis un téléphone de l’établissement (ou votre outil d’envoi groupé), puis cliquez sur « Envoyé ». {pending} message(s) en attente.</p>
      <Err msg={sp.error} />
      <p className="mb-3 text-sm">{sp.all ? <Link className="underline" href="/vie-scolaire/sms">Voir seulement les messages en attente</Link> : <Link className="underline" href="/vie-scolaire/sms?all=1">Voir tout l’historique</Link>}</p>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Créé le</th><th>Téléphone</th><th>Message</th><th>Statut</th><th></th></tr></thead><tbody>
        {rows.map((r) => (<tr key={r.id} className="border-t align-top"><td className="p-3 whitespace-nowrap">{r.createdAt.toLocaleString("fr-FR")}</td><td className="whitespace-nowrap">{r.toPhone}</td><td className="max-w-md">{r.body}<div className="text-xs text-slate-400">{r.body.length} caractères</div></td><td>{ST[r.status]}</td>
          <td className="space-x-1 whitespace-nowrap p-2">{r.status === "PENDING" && (<><form action={setSmsStatus} className="inline"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="SENT" /><button className="rounded border px-2 py-1">Envoyé</button></form><form action={setSmsStatus} className="inline"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="FAILED" /><button className="rounded border px-2 py-1">Échec</button></form></>)}</td></tr>))}
        {!rows.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucun message.</td></tr>}</tbody></table></div>
    </>
  );
}
