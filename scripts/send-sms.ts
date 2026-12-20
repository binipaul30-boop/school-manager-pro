/**
 * Envoie la file de SMS via une passerelle HTTP : POST SMS_API_URL, jeton « Bearer », corps {to, message}.
 * À adapter au fournisseur choisi. À lancer par UNE seule tâche planifiée : npm run sms:send
 */
import { makeClient } from "../src/lib/prismaClient";
import { db } from "../src/lib/db";
import { withSchool } from "../src/lib/tenant";
import { hasFeature, isBlocked, subscriptionState } from "../src/lib/features";

async function main() {
  const url = process.env.SMS_API_URL, token = process.env.SMS_API_TOKEN;
  if (!url || !token) throw new Error("SMS_API_URL et SMS_API_TOKEN sont requis : aucun SMS envoyé.");
  const platform = makeClient(process.env.DATABASE_PLATFORM_URL);
  const schools = await platform.school.findMany({ include: { subscription: { include: { plan: true } } } });
  let sent = 0, failed = 0;
  for (const s of schools) {
    if (isBlocked(subscriptionState(s, s.subscription)) || !hasFeature(s.subscription!.plan.features, "absences")) continue;
    await withSchool(s.id, async () => {
      for (const m of await db.smsOutbox.findMany({ where: { status: "PENDING", sentAt: null }, orderBy: { createdAt: "asc" }, take: 200 })) {
        // Réservation avant l'envoi : mieux vaut un SMS à vérifier qu'un SMS envoyé deux fois.
        if ((await db.smsOutbox.updateMany({ where: { id: m.id, status: "PENDING", sentAt: null }, data: { sentAt: new Date() } })).count !== 1) continue;
        const ok = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ to: m.toPhone, message: m.body }), signal: AbortSignal.timeout(10_000) }).then((r) => r.ok, () => false);
        await db.smsOutbox.update({ where: { id: m.id }, data: { status: ok ? "SENT" : "FAILED", sentAt: new Date() } });
        ok ? sent++ : failed++;
      }
    });
  }
  console.log(`${sent} envoyé(s), ${failed} échec(s)`);
  await platform.$disconnect();
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
