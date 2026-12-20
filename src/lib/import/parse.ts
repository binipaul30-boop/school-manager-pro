import { decodeText, parseCsv } from "./csv";
import { isBlank } from "./values";
import type { RawRow } from "./validate";
import { readXlsx } from "./xlsx";

export const MAX_BYTES = 5 * 1024 * 1024, MAX_ROWS = 5000;
export class ImportFileError extends Error {}

/** En-têtes = première ligne contenant au moins 2 cellules renseignées ; données = lignes suivantes. */
export function toTable(rows: RawRow[]) {
  const h = rows.findIndex((r) => r.cells.filter((c) => !isBlank(c)).length >= 2);
  if (h < 0) throw new ImportFileError("Aucune ligne d'en-têtes trouvée : la première ligne doit contenir les noms de colonnes (Nom, Prénoms, Sexe…).");
  const data = rows.slice(h + 1);
  if (data.length > MAX_ROWS) throw new ImportFileError(`Fichier trop volumineux : ${MAX_ROWS} lignes maximum par import (${data.length} trouvées). Découpez le fichier.`);
  return { headers: rows[h].cells, rows: data };
}

/** Contrôle du fichier (extension, taille, contenu réel) puis lecture. .xls (ancien format) est refusé volontairement. */
export async function readTable(filename: string, buf: Uint8Array) {
  const ext = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "";
  if (buf.length === 0) throw new ImportFileError("Le fichier est vide.");
  if (buf.length > MAX_BYTES) throw new ImportFileError(`Fichier trop lourd (${MAX_BYTES / 1024 / 1024} Mo maximum).`);
  if (ext === "xls") throw new ImportFileError("Le format .xls (ancien Excel) n'est pas accepté : ouvrez le fichier et enregistrez-le en .xlsx ou en CSV.");
  if (ext === "xlsx") {
    if (!(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 3 && buf[3] === 4)) throw new ImportFileError("Ce fichier n'est pas un classeur .xlsx valide (fichier corrompu ou renommé).");
    try { return toTable(await readXlsx(buf)); } catch (e) { if (e instanceof ImportFileError) throw e; throw new ImportFileError(e instanceof Error && /feuille/i.test(e.message) ? e.message : "Impossible de lire ce classeur : il est peut-être corrompu ou protégé par un mot de passe."); }
  }
  if (ext === "csv" || ext === "txt") {
    if (buf.subarray(0, 4096).includes(0)) throw new ImportFileError("Ce fichier n'est pas un CSV texte valide.");
    return toTable(parseCsv(decodeText(buf)).map((cells, i) => ({ line: i + 1, cells })));
  }
  throw new ImportFileError("Format non accepté : utilisez un fichier .xlsx ou .csv.");
}
