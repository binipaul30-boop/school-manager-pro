import Link from "next/link";
import type { ReactNode } from "react";

export const LEGAL_UPDATED = "22 décembre 2026";
const mark = "rounded bg-yellow-200 px-1 font-semibold text-slate-900";

/** Champ à compléter par l’éditeur : surligné en jaune, repérable par la recherche « À REMPLIR ». */
export function Todo({ children }: { children: string }) {
  return <mark className={mark}>{`[À REMPLIR : ${children}]`}</mark>;
}
/** Adresse e-mail provisoire : le domaine reste à renseigner (recherche « TON-DOMAINE »). */
export function Mail({ name }: { name: "privacy" | "contact" }) {
  return <mark className={mark}>{`${name}@[TON-DOMAINE]`}</mark>;
}
/** Point juridique à faire valider (recherche « À VÉRIFIER »). */
export function Verify() {
  return <mark className={mark}>[À VÉRIFIER par un juriste ivoirien]</mark>;
}
/** Champ que chaque école personnalise dans son propre modèle. */
export function SchoolField({ children }: { children: string }) {
  return <span className="rounded bg-sky-100 px-1 font-semibold text-navy-800">{`[${children}]`}</span>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-navy-800">{title}</h2>
      {children}
    </section>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6 leading-relaxed">
      <p className="text-sm"><Link href="/login" className="underline">← Connexion</Link></p>
      <h1 className="text-2xl font-bold text-navy-800">{title}</h1>
      <p className="text-sm text-slate-600">Dernière mise à jour : {LEGAL_UPDATED}</p>
      {/* À supprimer une fois tous les passages surlignés complétés. */}
      <p role="note" className="rounded border border-yellow-400 bg-yellow-50 p-3 text-sm">
        Document provisoire. Les passages surlignés en jaune (« À REMPLIR », « À VÉRIFIER », « TON-DOMAINE ») sont à compléter ou à faire valider avant toute publication.
      </p>
      {children}
      <nav className="flex gap-4 border-t pt-4 text-sm">
        <Link href="/privacy-policy" className="underline">Politique de confidentialité</Link>
        <Link href="/terms" className="underline">Conditions d’utilisation</Link>
      </nav>
    </main>
  );
}
