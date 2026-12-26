/**
 * Acc??s aux donn??es d'un ??tablissement. Trois protections cumul??es :
 *  1. une extension Prisma ajoute ?? schoolId ?? ?? chaque lecture, modification et suppression ;
 *  2. chaque op??ration s'ex??cute dans une transaction qui fixe app.school_id (Row-Level Security) ;
 *  3. la base elle-m??me renseigne schoolId ?? la cr??ation et refuse les r??f??rences crois??es.
 * Le code m??tier utilise ?? db ?? comme un client Prisma ordinaire.
 */
import { Prisma, type PrismaClient } from "@prisma/client";
import { makeClient } from "./prismaClient";
import { currentSchoolId } from "./tenant";

const g = globalThis as unknown as { app?: PrismaClient; rlsChecked?: boolean };
const base = () => (g.app ??= makeClient(process.env.DATABASE_URL));

const FILTERED = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy", "update", "updateMany", "delete", "deleteMany", "upsert"]);
const scoped = (schoolId: string) => base().$extends({
  query: {
    $allModels: {
      $allOperations({ operation, args, query }) {
        if (!FILTERED.has(operation)) return query(args);
        const a = (args ?? {}) as { where?: object };
        return query({ ...a, where: { ...a.where, schoolId } } as typeof args);
      },
    },
  },
});

type TxOptions = { timeout?: number; maxWait?: number; isolationLevel?: Prisma.TransactionIsolationLevel };
async function inSchool<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, opts?: TxOptions): Promise<T> {
  const schoolId = await currentSchoolId();
  return scoped(schoolId).$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    if (!g.rlsChecked) {
      // Un propri??taire ou un superutilisateur contournerait la RLS sans aucune erreur : on refuse de d??marrer ainsi.
      const [r] = await tx.$queryRaw<{ unsafe: boolean }[]>`SELECT (r.rolsuper OR r.rolbypassrls OR pg_get_userbyid(c.relowner) = current_user) AS unsafe
        FROM pg_roles r, pg_class c WHERE r.rolname = current_user AND c.oid = '"Student"'::regclass`;
      if (r.unsafe) throw new Error("DATABASE_URL doit utiliser le r??le smp_app (la Row-Level Security serait contourn??e).");
      g.rlsChecked = true;
    }
    return fn(tx as unknown as Prisma.TransactionClient);
  }, { maxWait: 15000, timeout: 30000, ...opts });
}

type Call = (tx: Prisma.TransactionClient) => Promise<unknown>;
/** Comme une promesse Prisma : rien ne part avant await, et elle peut ??tre group??e dans $transaction([...]). */
function deferred(call: Call) {
  let p: Promise<unknown> | undefined;
  const start = () => (p ??= inSchool(call));
  return {
    call,
    then: (ok?: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => start().then(ok, ko),
    catch: (ko: (e: unknown) => unknown) => start().catch(ko),
    finally: (f: () => void) => start().finally(f),
  };
}

export const db = new Proxy({} as PrismaClient, {
  get(_, prop: string) {
    if (prop === "$transaction")
      return (arg: unknown, opts?: TxOptions) =>
        Array.isArray(arg)
          ? inSchool(async (tx) => { const out = []; for (const op of arg as { call: Call }[]) out.push(await op.call(tx)); return out; }, opts)
          : inSchool(arg as Call, opts);
    if (prop.startsWith("$")) throw new Error(`${prop} n'est pas disponible sur le client d'??tablissement.`);
    return new Proxy({}, {
      get: (_m, op: string) => (args?: unknown) =>
        deferred((tx) => (tx as unknown as Record<string, Record<string, (a: unknown) => Promise<unknown>>>)[prop][op](args)),
    });
  },
});


