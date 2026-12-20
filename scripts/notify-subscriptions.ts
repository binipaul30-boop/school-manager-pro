/** À lancer une fois par jour (cron) : npm run subscriptions:notify */
import { makeClient } from "../src/lib/prismaClient";
import { notifyExpiring } from "../src/lib/billing";
const db = makeClient(process.env.DATABASE_PLATFORM_URL);
notifyExpiring(db).then((n) => console.log(`${n} notification(s)`)).finally(() => db.$disconnect());
