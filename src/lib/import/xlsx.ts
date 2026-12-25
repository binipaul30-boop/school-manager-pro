/** Valeur d'une cellule ExcelJS : texte enrichi, formule (résultat), lien hypertexte, erreur, date, nombre. */
export function cellToValue(v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v === "string" || typeof v === "number") return v;
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.richText)) return (o.richText as { text?: string }[]).map((t) => t.text ?? "").join("");
    if ("result" in o) return cellToValue(o.result);
    if ("error" in o) return null;
    if (typeof o.text === "string") return o.text;
  }
  return null;
}

/** Lit la première feuille d'un .xlsx. Les lignes vides sont ignorées ; `line` = numéro de ligne dans Excel. */
export async function readXlsx(buf: Uint8Array): Promise<{ line: number; cells: unknown[] }[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.worksheets.find((w) => w.state === "visible" && w.actualRowCount > 0);
  if (!ws) throw new Error("Le classeur ne contient aucune feuille avec des données.");
  if (ws.actualRowCount > 6000) throw new Error("Feuille trop volumineuse (6000 lignes maximum).");
  const rows: { line: number; cells: unknown[] }[] = [];
  ws.eachRow({ includeEmpty: false }, (row, line) => {
    const cells: unknown[] = [];
    row.eachCell({ includeEmpty: true }, (c, col) => { if (col <= 60) cells[col - 1] = cellToValue(c.value); });
    rows.push({ line, cells: Array.from(cells, (x) => x ?? null) });
  });
  return rows;
}
