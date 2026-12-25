// Règles pures sur les sujets d'examen (testables sans serveur).
export const MAX_FILE = 15 * 1024 * 1024, MAX_FILES = 10, MAX_TOTAL = 60 * 1024 * 1024;
export const EXTS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "jpg", "jpeg", "png"] as const;
export const INLINE_OK = new Set(["pdf", "jpg", "jpeg", "png"]);   // les formats Office se téléchargent, ils ne s'affichent pas dans le navigateur
export const MIME: Record<string, string> = {
  pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
};
export const KIND_LABEL: Record<string, string> = { TRIMESTRIEL: "Examen trimestriel", COMPOSITION: "Composition", BLANC: "Examen blanc", FIN_ANNEE: "Évaluation de fin d'année", SPECIAL: "Examen spécial" };
export const STATUS_LABEL: Record<string, string> = { PREPARATION: "En préparation", IMPORTED: "Sujet importé", PENDING: "En attente de validation", VALIDATED: "Validé", ARCHIVED: "Archivé", DONE: "Examen terminé" };

const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], ZIP = [0x50, 0x4b, 0x03, 0x04];
const starts = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);
const SIG: Record<string, number[]> = { pdf: [0x25, 0x50, 0x44, 0x46], doc: OLE, xls: OLE, ppt: OLE, docx: ZIP, xlsx: ZIP, pptx: ZIP, jpg: [0xff, 0xd8, 0xff], jpeg: [0xff, 0xd8, 0xff], png: [0x89, 0x50, 0x4e, 0x47] };
export const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

/** Contrôle d'un fichier téléversé : extension autorisée, taille, ET contenu réel (signature) cohérent avec l'extension. */
export function checkUpload(name: string, size: number, head: Uint8Array): { ok: true; ext: string } | { ok: false; error: string } {
  const ext = extOf(name);
  if (!(EXTS as readonly string[]).includes(ext)) return { ok: false, error: `Format refusé : « ${name} ». Formats acceptés : PDF, Word, Excel, PowerPoint, JPG, PNG.` };
  if (size === 0) return { ok: false, error: `« ${name} » est vide.` };
  if (size > MAX_FILE) return { ok: false, error: `« ${name} » dépasse ${MAX_FILE / 1024 / 1024} Mo.` };
  if (!starts(head, SIG[ext])) return { ok: false, error: `« ${name} » ne correspond pas à son format ${ext.toUpperCase()} (fichier corrompu ou renommé).` };
  return { ok: true, ext };
}

/** Nom d'affichage assaini : pas de chemin, pas de caractères de contrôle, longueur bornée. */
export function safeName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "fichier";
  const clean = base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "_").replace(/^\.+/, "").trim();
  const ext = extOf(clean), stem = ext ? clean.slice(0, -(ext.length + 1)) : clean;
  return (stem.slice(0, 100) || "fichier") + (ext ? "." + ext : "");
}
export const contentDisposition = (name: string, inline: boolean) =>
  `${inline ? "inline" : "attachment"}; filename="${name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`;

/** Deux épreuves se chevauchent-elles ? (même jour supposé ; sans heure de début, on ne peut pas conclure) */
export function overlaps(a: { startTime?: string | null; durationMin: number }, b: { startTime?: string | null; durationMin: number }) {
  if (!a.startTime || !b.startTime) return false;
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(a.startTime) < m(b.startTime) + b.durationMin && m(b.startTime) < m(a.startTime) + a.durationMin;
}
export function displayStatus(e: { status: string; date: Date }, today = new Date()) {
  const d = new Date(e.date), t = new Date(today); d.setHours(0, 0, 0, 0); t.setHours(0, 0, 0, 0);
  return e.status === "VALIDATED" && d < t ? "DONE" : e.status;
}
export const KIND_TO_EVAL = { TRIMESTRIEL: "COMPOSITION", COMPOSITION: "COMPOSITION", BLANC: "EXAMEN_BLANC", FIN_ANNEE: "COMPOSITION", SPECIAL: "DEVOIR" } as const;
