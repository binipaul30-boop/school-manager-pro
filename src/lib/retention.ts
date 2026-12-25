/**
 * Durées de conservation : SOURCE UNIQUE.
 * La politique de confidentialité (/privacy-policy) et les conditions d’utilisation (/terms) lisent ces valeurs.
 * Le code de purge (M7) doit lire ces mêmes valeurs : aucun chiffre ne doit être écrit ailleurs.
 */
export type Retention = { label: string; years?: number; days?: number; hours?: number };

export const RETENTION = {
  /** Dossier scolaire et notes : à compter du départ de l’élève. */
  schoolRecords: { label: "5 ans après le départ de l’élève", years: 5 },
  /** Reçus, factures : durée OHADA, à faire vérifier par un juriste ivoirien. */
  financialDocs: { label: "10 ans", years: 10 },
  /** Événements LOGIN / LOGIN_FAILED du journal d’audit. */
  loginLogs: { label: "1 an", days: 365 },
  /** Table LoginAttempt (limitation des tentatives). */
  failedLogins: { label: "24 heures", hours: 24 },
  /** Enregistrements de la table Session (la validité d’une session reste de 8 h, voir auth.ts). */
  sessions: { label: "90 jours", days: 90 },
  /** Journal d’audit (table AuditLog). */
  auditLog: { label: "1 an", days: 365 },
  /** Établissement suspendu ou résilié : restitution des données puis suppression. */
  closedSchool: { label: "90 jours", days: 90 },
} as const satisfies Record<string, Retention>;
