// Reconnaissance des colonnes d'un fichier d'import (tolérante : accents, casse, ponctuation, synonymes courants).
export type ImportType = "students" | "teachers" | "staff";
export const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const COMMON = {
  lastName: ["nom", "nom de famille", "nom eleve", "nom enseignant", "nom et prenoms"],
  firstName: ["prenom", "prenoms", "prenom s"],
  sex: ["sexe", "genre"],
};
const SYN: Record<ImportType, Record<string, string[]>> = {
  students: { ...COMMON,
    matricule: ["matricule", "n matricule", "numero matricule"], birthDate: ["date de naissance", "date naissance", "naissance", "ne le", "nee le"], birthPlace: ["lieu de naissance", "lieu naissance"],
    nationality: ["nationalite"], address: ["adresse"], phone: ["telephone eleve", "contact eleve", "tel eleve"], previousSchool: ["etablissement d origine", "ecole d origine", "etablissement origine"],
    lastClass: ["derniere classe", "derniere classe frequentee"], classroom: ["classe", "classe d affectation", "affectation", "classe actuelle"],
    guardianName: ["parent", "tuteur", "parent tuteur", "nom du parent", "nom du tuteur", "nom parent", "nom tuteur", "responsable", "parent ou tuteur"],
    guardianPhone: ["telephone parent", "contact parent", "tel parent", "telephone du parent", "contact du parent", "telephone tuteur", "contact tuteur", "telephone", "contact"],
    guardianRelation: ["lien", "lien de parente", "parente", "lien parent"] },
  teachers: { ...COMMON, phone: ["telephone", "tel", "contact", "mobile"], email: ["email", "e mail", "mail", "courriel", "adresse e mail"], address: ["adresse"], qualification: ["qualification", "diplome", "discipline"],
    contract: ["contrat", "type de contrat", "statut contractuel"], status: ["statut", "situation"], hiredOn: ["date d embauche", "embauche", "date embauche", "date de recrutement"] },
  staff: { ...COMMON, phone: ["telephone", "tel", "contact", "mobile"], email: ["email", "e mail", "mail", "courriel", "adresse e mail"], function: ["fonction", "poste", "emploi"],
    contract: ["contrat", "type de contrat"], status: ["statut", "situation"], hiredOn: ["date d embauche", "embauche", "date embauche", "date de recrutement"] },
};
export const REQUIRED: Record<ImportType, string[]> = { students: ["lastName", "firstName", "sex", "classroom", "guardianName", "guardianPhone"], teachers: ["lastName", "firstName", "sex"], staff: ["lastName", "firstName", "sex", "function"] };
export const FIELD_LABEL: Record<string, string> = {
  lastName: "Nom", firstName: "Prénoms", sex: "Sexe", matricule: "Matricule", birthDate: "Date de naissance", birthPlace: "Lieu de naissance", nationality: "Nationalité", address: "Adresse", phone: "Téléphone",
  previousSchool: "Établissement d'origine", lastClass: "Dernière classe", classroom: "Classe", guardianName: "Parent ou tuteur", guardianPhone: "Téléphone du parent", guardianRelation: "Lien", email: "E-mail",
  qualification: "Qualification", contract: "Contrat", status: "Statut", hiredOn: "Date d'embauche", function: "Fonction",
};

/** Associe chaque champ à l'indice de sa colonne. Le premier synonyme rencontré gagne ; une colonne n'est utilisée qu'une fois. */
export function mapHeaders(headers: unknown[], type: ImportType) {
  const index: Record<string, number> = {}, used = new Set<number>(), h = headers.map(norm);
  for (const [field, syns] of Object.entries(SYN[type])) {
    const i = h.findIndex((x, k) => !used.has(k) && syns.includes(x));
    if (i >= 0) { index[field] = i; used.add(i); }
  }
  return { index, missing: REQUIRED[type].filter((f) => !(f in index)), unknown: headers.filter((_, k) => !used.has(k) && h[k] !== "").map(String) };
}

/** Modèle CSV à télécharger : en-têtes officiels et une ligne d'exemple. */
export function templateCsv(type: ImportType) {
  const t = {
    students: [["Nom", "Prénoms", "Sexe", "Date de naissance", "Lieu de naissance", "Classe", "Parent ou tuteur", "Téléphone du parent", "Lien", "Matricule (facultatif)"], ["KONÉ", "Awa", "F", "12/05/2013", "Abidjan", "6e A", "Koné Ali", "0700000001", "Père", ""]],
    teachers: [["Nom", "Prénoms", "Sexe", "Téléphone", "E-mail", "Qualification", "Contrat", "Statut", "Date d'embauche"], ["DIALLO", "Moussa", "M", "0500000001", "m.diallo@ecole.ci", "Licence en mathématiques", "CDI", "Actif", "01/09/2020"]],
    staff: [["Nom", "Prénoms", "Sexe", "Fonction", "Téléphone", "E-mail", "Contrat", "Statut", "Date d'embauche"], ["TRAORÉ", "Fatou", "F", "Secrétaire", "0100000001", "", "CDI", "Actif", "15/10/2019"]],
  }[type];
  return "\ufeff" + t.map((r) => r.map((c) => `"${c}"`).join(";")).join("\r\n") + "\r\n";
}
