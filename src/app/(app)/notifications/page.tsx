import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { markNotificationsRead } from "../vie-scolaire/actions";

export default async function Notifications() {
  const user = await requireUser();
  const list = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 });
  const unread = list.filter((n) => !n.readAt).length;
  return (
    <>
      <div className="mb-3 flex items-center justify-between"><h1 className="text-2xl font-bold text-navy-800">Notifications</h1>{unread > 0 && <form action={markNotificationsRead}><button className="rounded border px-3 py-1.5 text-sm">Tout marquer comme lu ({unread})</button></form>}</div>
      <div className="max-w-3xl space-y-2">{list.map((n) => (<div key={n.id} className={`rounded-lg border p-4 ${n.readAt ? "bg-white" : "border-navy-700 bg-sky-100"}`}><div className="flex justify-between gap-2"><b className="text-sm">{n.title}</b><span className="text-xs text-slate-500">{n.createdAt.toLocaleString("fr-FR")}</span></div><p className="mt-1 text-sm">{n.body}</p>{n.link && <Link className="mt-1 inline-block text-sm underline" href={n.link}>Voir le détail</Link>}</div>))}
        {!list.length && <p className="text-slate-500">Aucune notification.</p>}</div>
    </>
  );
}
