// Règles PURES de l'emploi du temps : conflits, volumes horaires, placement d'une séance, génération automatique.
// Convention : le volume horaire hebdomadaire d'une matière se compte en CRÉNEAUX de cours (« heures de cours »).
export type L = { id?: string; classroomId: string; teacherId: string | null; roomId: string | null; classSubjectId: string; day: number; slotId: string };
export type CS = { id: string; classroomId: string; teacherId: string | null; weeklyHours: number };
export type Conflict = { kind: "class" | "teacher" | "room"; ref: string; day: number; slotId: string; lessons: L[] };

/** Toutes les doubles réservations : même classe, même enseignant ou même salle au même jour et créneau. */
export function findConflicts(lessons: L[]): Conflict[] {
  const g = new Map<string, Conflict>();
  const add = (kind: Conflict["kind"], ref: string | null, l: L) => { if (!ref) return; const k = `${kind}|${ref}|${l.day}|${l.slotId}`, c = g.get(k) ?? { kind, ref, day: l.day, slotId: l.slotId, lessons: [] }; c.lessons.push(l); g.set(k, c); };
  for (const l of lessons) { add("class", l.classroomId, l); add("teacher", l.teacherId, l); add("room", l.roomId, l); }
  return [...g.values()].filter((c) => c.lessons.length > 1);
}

/** Volume prévu / planifié par matière de classe : OK, MISSING (heures non planifiées) ou EXCESS (dépassement). */
export function volumeReport(css: CS[], lessons: L[]) {
  const planned = new Map<string, number>();
  for (const l of lessons) planned.set(l.classSubjectId, (planned.get(l.classSubjectId) ?? 0) + 1);
  return css.map((c) => { const p = planned.get(c.id) ?? 0; return { classSubjectId: c.id, required: c.weeklyHours, planned: p, delta: p - c.weeklyHours, status: p === c.weeklyHours ? ("OK" as const) : p < c.weeklyHours ? ("MISSING" as const) : ("EXCESS" as const) }; });
}

export type Refusal = { code: "PAUSE" | "DAY" | "CLASS_BUSY" | "TEACHER_BUSY" | "ROOM_BUSY" | "ROOM_UNAVAILABLE" | "VOLUME"; with?: L };
/** Peut-on ajouter cette séance ? Retourne TOUTES les raisons de refus, pas seulement la première. */
export function canPlace(l: L, existing: L[], o: { cs: CS; slotKind: string; dayAllowed: boolean; roomStatus?: string | null }): Refusal[] {
  const r: Refusal[] = [], same = (x: L) => x.day === l.day && x.slotId === l.slotId && x.id !== l.id;
  if (o.slotKind !== "COURSE") r.push({ code: "PAUSE" });
  if (!o.dayAllowed) r.push({ code: "DAY" });
  const c = existing.find((x) => same(x) && x.classroomId === l.classroomId); if (c) r.push({ code: "CLASS_BUSY", with: c });
  const t = l.teacherId ? existing.find((x) => same(x) && x.teacherId === l.teacherId) : undefined; if (t) r.push({ code: "TEACHER_BUSY", with: t });
  const m = l.roomId ? existing.find((x) => same(x) && x.roomId === l.roomId) : undefined; if (m) r.push({ code: "ROOM_BUSY", with: m });
  if (l.roomId && o.roomStatus && o.roomStatus !== "AVAILABLE") r.push({ code: "ROOM_UNAVAILABLE" });
  if (existing.filter((x) => x.classSubjectId === l.classSubjectId && x.id !== l.id).length >= o.cs.weeklyHours) r.push({ code: "VOLUME" });
  return r;
}

export type GenCS = CS & { classroomRoomId: string | null; enrolled: number };
export type GenRoom = { id: string; capacity: number; status: string; isClassroom: boolean };
/**
 * Génération gloutonne et déterministe : les matières les plus contraintes (enseignants les plus chargés) d'abord ; chaque séance va au
 * (jour, créneau) de moindre coût (répartir sur la semaine, éviter 2 séances de la même matière le même jour, équilibrer les journées de la classe).
 * Ne déplace jamais l'existant. Ce qui ne peut pas être placé est rapporté, jamais forcé.
 */
export function generate(i: { classSubjects: GenCS[]; slots: { id: string; position: number; kind: string }[]; days: number[]; rooms: GenRoom[]; existing: L[] }) {
  const slots = i.slots.filter((s) => s.kind === "COURSE").sort((a, b) => a.position - b.position), days = [...i.days].sort((a, b) => a - b);
  const busy = { class: new Set<string>(), teacher: new Set<string>(), room: new Set<string>() }, planned = new Map<string, number>();
  const key = (a: string, d: number, s: string) => `${a}|${d}|${s}`, dayLoad = new Map<string, number>(), subjDay = new Map<string, number>(), tDay = new Map<string, number>();
  const note = (l: L) => {
    busy.class.add(key(l.classroomId, l.day, l.slotId)); if (l.teacherId) busy.teacher.add(key(l.teacherId, l.day, l.slotId)); if (l.roomId) busy.room.add(key(l.roomId, l.day, l.slotId));
    planned.set(l.classSubjectId, (planned.get(l.classSubjectId) ?? 0) + 1);
    const a = `${l.classroomId}|${l.day}`, b = `${l.classSubjectId}|${l.day}`, c = `${l.teacherId}|${l.day}`;
    dayLoad.set(a, (dayLoad.get(a) ?? 0) + 1); subjDay.set(b, (subjDay.get(b) ?? 0) + 1); if (l.teacherId) tDay.set(c, (tDay.get(c) ?? 0) + 1);
  };
  i.existing.forEach(note);
  const teacherLoad = new Map<string, number>();
  for (const c of i.classSubjects) if (c.teacherId) teacherLoad.set(c.teacherId, (teacherLoad.get(c.teacherId) ?? 0) + c.weeklyHours);
  const order = [...i.classSubjects].sort((a, b) => (teacherLoad.get(b.teacherId ?? "") ?? 0) - (teacherLoad.get(a.teacherId ?? "") ?? 0) || b.weeklyHours - a.weeklyHours || (a.id < b.id ? -1 : 1));
  const placements: L[] = [], unplaced: { classSubjectId: string; missing: number }[] = [];
  let withoutRoom = 0;
  const pickRoom = (c: GenCS, d: number, s: string) => {
    const free = (r: GenRoom) => r.status === "AVAILABLE" && !busy.room.has(key(r.id, d, s));
    const own = i.rooms.find((r) => r.id === c.classroomRoomId); if (own && free(own)) return own.id;
    const fits = i.rooms.filter((r) => r.isClassroom && free(r) && r.capacity >= c.enrolled).sort((a, b) => a.capacity - b.capacity || (a.id < b.id ? -1 : 1))[0];
    return (fits ?? i.rooms.filter((r) => r.isClassroom && free(r))[0])?.id ?? null;
  };
  for (const c of order) {
    let missing = c.weeklyHours - (planned.get(c.id) ?? 0);
    while (missing > 0) {
      let best: { cost: number; day: number; slot: string; idx: number } | null = null;
      for (const d of days) slots.forEach((s, idx) => {
        if (busy.class.has(key(c.classroomId, d, s.id)) || (c.teacherId && busy.teacher.has(key(c.teacherId, d, s.id)))) return;
        const cost = 100 * (subjDay.get(`${c.id}|${d}`) ?? 0) + 3 * (dayLoad.get(`${c.classroomId}|${d}`) ?? 0) + (c.teacherId ? 2 * (tDay.get(`${c.teacherId}|${d}`) ?? 0) : 0) + idx * 0.01;
        if (!best || cost < best.cost) best = { cost, day: d, slot: s.id, idx };
      });
      if (!best) break;
      const b = best as { day: number; slot: string }, roomId = pickRoom(c, b.day, b.slot);
      if (!roomId) withoutRoom++;
      const l: L = { classroomId: c.classroomId, teacherId: c.teacherId, roomId, classSubjectId: c.id, day: b.day, slotId: b.slot };
      placements.push(l); note(l); missing--;
    }
    if (missing > 0) unplaced.push({ classSubjectId: c.id, missing });
  }
  return { placements, unplaced, withoutRoom };
}

export const DAY_NAME = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export type LessonInfo = { className: string; subject: string; teacher: string | null; room: string | null };
/** Phrases de refus lisibles : on nomme la séance qui bloque, pour que l'utilisateur sache quoi déplacer. */
export function describeRefusals(refusals: Refusal[], info: Map<string, LessonInfo>, ctx: { teacher?: string | null; room?: string | null; className: string }) {
  const w = (r: Refusal) => (r.with?.id ? info.get(r.with.id) : undefined);
  return refusals.map((r) => {
    const i = w(r);
    switch (r.code) {
      case "PAUSE": return "Ce créneau est une pause : aucun cours possible.";
      case "DAY": return "Ce jour n'est pas un jour de cours (voir « Créneaux et jours »).";
      case "CLASS_BUSY": return `La classe ${ctx.className} a déjà cours à ce créneau${i ? ` (${i.subject})` : ""}.`;
      case "TEACHER_BUSY": return `${ctx.teacher ?? "L'enseignant"} a déjà cours à ce créneau${i ? ` (${i.className}, ${i.subject})` : ""}.`;
      case "ROOM_BUSY": return `La salle ${ctx.room ?? ""} est déjà occupée à ce créneau${i ? ` (${i.className})` : ""}.`;
      case "ROOM_UNAVAILABLE": return `La salle ${ctx.room ?? ""} est indisponible (travaux, réservée ou hors service).`;
      case "VOLUME": return "Le volume horaire hebdomadaire de cette matière est déjà atteint : augmentez-le dans la fiche de la classe ou retirez une séance.";
    }
  });
}
