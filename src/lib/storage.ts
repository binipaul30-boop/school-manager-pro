import path from "node:path";

/** Un dossier privé par établissement : <UPLOAD_DIR>/<schoolId>/… (hors du dossier public). */
export function schoolDir(schoolId: string, ...parts: string[]) {
  if (!/^[A-Za-z0-9_-]+$/.test(schoolId)) throw new Error("Identifiant d'établissement invalide.");
  return path.join(process.env.UPLOAD_DIR ?? "./storage", schoolId, ...parts.map((p) => path.basename(p)));
}
