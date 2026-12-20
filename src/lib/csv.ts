/** Cellule CSV sûre : guillemets doublés et neutralisation des formules (=, +, -, @) à l'ouverture dans Excel. */
export const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
