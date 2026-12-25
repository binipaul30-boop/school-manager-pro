/** Décodage et lecture d'un CSV : UTF-8 (avec ou sans BOM), à défaut Windows-1252 ; séparateur ; , ou tabulation détecté ; guillemets et retours à la ligne dans les cellules. */
export function decodeText(buf: Uint8Array): string {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^\uFEFF/, ""); }
  catch { return new TextDecoder("windows-1252").decode(buf); }
}
function detectDelimiter(text: string) {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  let best = ";", max = -1;
  for (const d of [";", ",", "\t"]) { let n = 0, q = false; for (const c of first) { if (c === '"') q = !q; else if (c === d && !q) n++; } if (n > max) { max = n; best = d; } }
  return best;
}
export function parseCsv(text: string): string[][] {
  const d = detectDelimiter(text), rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === "") q = true;
    else if (c === d) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
