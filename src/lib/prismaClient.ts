import { PrismaClient } from "@prisma/client";
export const makeClient = (url?: string) => new PrismaClient(url ? { datasourceUrl: url } : undefined);
