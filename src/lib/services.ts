import { db } from "./db";
import type { Resource } from "./permissions";
import { UserError } from "./errors";

export type Field = { name: string; label: string; type?: "number" | "date" | "student" | "book" | "roomType"; optional?: boolean; createOnly?: boolean };
type Row = { id: string; cells: string[]; closable?: boolean };
type Module = { title: string; res: Resource; fields: Field[]; heads: string[]; list: () => Promise<Row[]>; create: (v: Record<string, string>) => Promise<{ id: string }>; close?: { label: string; run: (id: string) => Promise<unknown> }; values: (id: string) => Promise<Record<string, string>>; update: (id: string, v: Record<string, string>) => Promise<unknown> };

export const ROOM_TYPES = { CLASSROOM: "Salle de classe", LAB: "Laboratoire", SPECIALIZED: "Spécialisée", SPORT: "Sport", COMMON: "Commune", LIBRARY: "Bibliothèque", INFIRMARY: "Infirmerie" };
const day = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });
const int = (s: string) => { const n = Number(s); if (!Number.isInteger(n) || n < 1) throw new UserError("Nombre entier positif attendu."); return n; };
const date = (s: string) => { const d = new Date(s); if (Number.isNaN(d.getTime())) throw new UserError("Date invalide."); return d; };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const names = async () => new Map((await db.student.findMany({ select: { id: true, lastName: true, firstName: true } })).map((s) => [s.id, `${s.lastName} ${s.firstName}`]));

const service = (kind: "CANTEEN" | "TRANSPORT", title: string, res: Resource, label: string): Module => ({
  title, res, heads: ["Élève", label],
  fields: [{ name: "studentId", label: "Élève", type: "student", createOnly: true }, { name: "detail", label }, { name: "amount", label: "Montant à facturer en FCFA (facultatif)", type: "number", optional: true, createOnly: true }],
  list: async () => { const n = await names(); return (await db.serviceEnrollment.findMany({ where: { kind, endedAt: null } })).map((r) => ({ id: r.id, cells: [n.get(r.studentId) ?? "", r.detail], closable: true })); },
  create: async (v) => {
    if (await db.serviceEnrollment.findFirst({ where: { kind, studentId: v.studentId, endedAt: null } })) throw new UserError("Cet élève est déjà inscrit à ce service.");
    const amount = v.amount ? int(v.amount) : 0;
    return db.$transaction(async (tx) => {
      if (amount) {
        const e = await tx.enrollment.findFirst({ where: { studentId: v.studentId, status: "ENROLLED", year: { current: true } } });
        if (!e) throw new UserError("Élève sans inscription validée cette année : impossible de facturer.");
        await tx.charge.create({ data: { enrollmentId: e.id, kind, label: `${title} · ${v.detail}`, amount } });
      }
      return tx.serviceEnrollment.create({ data: { kind, studentId: v.studentId, detail: v.detail } });
    }, { isolationLevel: "Serializable" });
  },
  values: async (id) => ({ detail: (await db.serviceEnrollment.findFirstOrThrow({ where: { id, kind } })).detail }),
  update: (id, v) => db.serviceEnrollment.updateMany({ where: { id, kind, endedAt: null }, data: { detail: v.detail } }),
  close: { label: "Désinscrire", run: (id) => db.serviceEnrollment.updateMany({ where: { id, kind, endedAt: null }, data: { endedAt: new Date() } }) },
});

export const MODULES: Record<string, Module> = {
  bibliotheque: {
    title: "Bibliothèque", res: "library", heads: ["Titre", "Auteur", "Disponibles"],
    fields: [{ name: "title", label: "Titre" }, { name: "author", label: "Auteur" }, { name: "copies", label: "Exemplaires", type: "number" }],
    list: async () => {
      const [books, loans] = await Promise.all([db.book.findMany({ orderBy: { title: "asc" } }), db.loan.findMany({ where: { returnedAt: null } })]);
      return books.map((b) => ({ id: b.id, cells: [b.title, b.author, `${b.copies - loans.filter((l) => l.bookId === b.id).length} / ${b.copies}`] }));
    },
    create: (v) => db.book.create({ data: { title: v.title, author: v.author, copies: int(v.copies) } }),
    values: async (id) => { const b = await db.book.findUniqueOrThrow({ where: { id } }); return { title: b.title, author: b.author, copies: String(b.copies) }; },
    update: (id, v) => db.$transaction(async (tx) => {
      const copies = int(v.copies);
      if (copies < (await tx.loan.count({ where: { bookId: id, returnedAt: null } }))) throw new UserError("Il y a plus d'exemplaires prêtés que ce nombre.");
      return tx.book.update({ where: { id }, data: { title: v.title, author: v.author, copies } });
    }, { isolationLevel: "Serializable" }),
  },
  prets: {
    title: "Prêts de livres", res: "library", heads: ["Livre", "Élève", "À rendre le"],
    fields: [{ name: "bookId", label: "Livre", type: "book", createOnly: true }, { name: "studentId", label: "Élève", type: "student", createOnly: true }, { name: "dueOn", label: "Retour prévu", type: "date" }],
    list: async () => {
      const [n, books, loans] = await Promise.all([names(), db.book.findMany(), db.loan.findMany({ where: { returnedAt: null }, orderBy: { dueOn: "asc" } })]);
      return loans.map((l) => ({ id: l.id, closable: true, cells: [books.find((b) => b.id === l.bookId)?.title ?? "", n.get(l.studentId) ?? "", day(l.dueOn) + (l.dueOn < new Date() ? " · en retard" : "")] }));
    },
    // Transaction sérialisable : deux prêts simultanés ne peuvent pas sortir le même dernier exemplaire.
    create: (v) => db.$transaction(async (tx) => {
      const book = await tx.book.findUniqueOrThrow({ where: { id: v.bookId } });
      if ((await tx.loan.count({ where: { bookId: book.id, returnedAt: null } })) >= book.copies) throw new UserError("Aucun exemplaire disponible.");
      return tx.loan.create({ data: { bookId: book.id, studentId: v.studentId, dueOn: date(v.dueOn) } });
    }, { isolationLevel: "Serializable" }),
    values: async (id) => ({ dueOn: iso((await db.loan.findUniqueOrThrow({ where: { id } })).dueOn) }),
    update: (id, v) => db.loan.updateMany({ where: { id, returnedAt: null }, data: { dueOn: date(v.dueOn) } }),
    close: { label: "Rendu", run: (id) => db.loan.updateMany({ where: { id, returnedAt: null }, data: { returnedAt: new Date() } }) },
  },
  cantine: service("CANTEEN", "Cantine", "canteen", "Formule"),
  transport: service("TRANSPORT", "Transport", "transport", "Ligne et arrêt"),
  agenda: {
    title: "Agenda", res: "agenda", heads: ["Date", "Événement", "Détails"],
    fields: [{ name: "date", label: "Date", type: "date" }, { name: "title", label: "Événement" }, { name: "details", label: "Détails" }],
    list: async () => (await db.event.findMany({ orderBy: { date: "asc" } })).map((e) => ({ id: e.id, cells: [day(e.date), e.title, e.details], closable: true })),
    create: (v) => db.event.create({ data: { date: date(v.date), title: v.title, details: v.details } }),
    values: async (id) => { const e = await db.event.findUniqueOrThrow({ where: { id } }); return { date: iso(e.date), title: e.title, details: e.details }; },
    update: (id, v) => db.event.update({ where: { id }, data: { date: date(v.date), title: v.title, details: v.details } }),
    close: { label: "Supprimer", run: (id) => db.event.deleteMany({ where: { id } }) },
  },
  salles: {
    title: "Salles", res: "classes", heads: ["Code", "Type", "Capacité"],
    fields: [{ name: "code", label: "Code" }, { name: "type", label: "Type", type: "roomType" }, { name: "capacity", label: "Capacité", type: "number" }],
    list: async () => (await db.room.findMany({ orderBy: { code: "asc" } })).map((r) => ({ id: r.id, cells: [r.code, ROOM_TYPES[r.type], String(r.capacity)] })),
    create: (v) => {
      if (!(v.type in ROOM_TYPES)) throw new UserError("Type de salle inconnu.");
      return db.room.create({ data: { code: v.code, type: v.type as keyof typeof ROOM_TYPES, capacity: int(v.capacity) } });
    },
    values: async (id) => { const r = await db.room.findUniqueOrThrow({ where: { id } }); return { code: r.code, type: r.type, capacity: String(r.capacity) }; },
    update: (id, v) => {
      if (!(v.type in ROOM_TYPES)) throw new UserError("Type de salle inconnu.");
      return db.room.update({ where: { id }, data: { code: v.code, type: v.type as keyof typeof ROOM_TYPES, capacity: int(v.capacity) } });
    },
  },
};
