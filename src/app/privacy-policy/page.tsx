import type { ReactNode } from "react";
import { LegalPage, Mail, SchoolField, Section, Todo, Verify } from "@/components/legal";
import { RETENTION } from "@/lib/retention";

export const metadata = { title: "Politique de confidentialité — School Manager Pro" };

const ROWS: [string, ReactNode][] = [
  ["Dossier scolaire et notes", RETENTION.schoolRecords.label],
  ["Pièces financières (reçus, factures)", <>{RETENTION.financialDocs.label} (durée OHADA) <Verify /></>],
  ["Journaux de connexion", RETENTION.loginLogs.label],
  ["Échecs de connexion", RETENTION.failedLogins.label],
  ["Sessions", RETENTION.sessions.label],
  ["Journal d’audit", RETENTION.auditLog.label],
  ["Établissement suspendu ou résilié", `Restitution des données, puis suppression sous ${RETENTION.closedSchool.label}`],
];

export default function PrivacyPolicy() {
  return (
    <LegalPage title="Politique de confidentialité">
      <p>
        Cette page explique quelles données personnelles la plateforme School Manager Pro traite, pourquoi, pendant combien de temps, et comment exercer vos droits. Elle s’appuie sur la loi ivoirienne n°2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel.
      </p>

      <Section title="1. Qui est responsable de quoi">
        <div role="note" className="rounded border-2 border-navy-700 bg-sky-100 p-4">
          <p className="font-semibold">« Chaque école est responsable de ses élèves »</p>
          <p className="text-sm">Les données des élèves, des parents, des enseignants et du personnel appartiennent à l’école qui les saisit, et c’est elle qui en répond.</p>
        </div>
        <p>Deux acteurs interviennent, chacun pour sa part (double responsabilité) :</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>L’éditeur de la plateforme</strong> : <Todo>nom de l’entreprise ou de l’éditeur</Todo>, Abidjan, Côte d’Ivoire. Il est responsable de la plateforme elle-même : comptes administrateurs, sécurité et hébergement.
          </li>
          <li>
            <strong>Chaque école</strong> : elle est responsable de ses propres données, c’est-à-dire de ses élèves, de ses enseignants et de ses parents. L’éditeur fournit l’outil et héberge ces données pour le compte de l’école, selon ses instructions.
          </li>
        </ul>
      </Section>

      <Section title="2. Données traitées">
        <ul className="list-disc space-y-1 pl-6">
          <li><strong>Comptes utilisateurs</strong> : nom, adresse e-mail, rôle, mot de passe (conservé uniquement sous forme de condensat irréversible, jamais en clair), date de dernière connexion.</li>
          <li><strong>Élèves (souvent mineurs)</strong> : matricule, nom, prénoms, sexe, date et lieu de naissance, nationalité, adresse, téléphone, photo, établissement et classe précédents, inscriptions, notes, bulletins, absences, retards, sanctions et distinctions, frais de scolarité et paiements.</li>
          <li><strong>Parents ou tuteurs</strong> : nom, téléphone, adresse e-mail, lien avec l’élève.</li>
          <li><strong>Enseignants et personnel</strong> : identité, coordonnées, qualification ou fonction, contrat, date d’embauche, salaire, photo (enseignants).</li>
          <li><strong>Données techniques</strong> : adresse IP (lorsqu’elle est fiable), type de navigateur, sessions, tentatives de connexion, journal d’audit des actions effectuées.</li>
          <li>Aucune empreinte ni donnée biométrique n’est enregistrée. Aucune donnée de santé n’est prévue dans l’application.</li>
        </ul>
      </Section>

      <Section title="3. Pourquoi ces données sont utilisées">
        <ul className="list-disc space-y-1 pl-6">
          <li>Gérer la scolarité : inscriptions, classes, notes, bulletins, emploi du temps, absences et vie scolaire (par l’école).</li>
          <li>Gérer les finances de l’école : frais de scolarité, reçus, factures (par l’école).</li>
          <li>Gérer les comptes et sécuriser la plateforme : connexion, limitation des tentatives, journal d’audit (par l’éditeur).</li>
          <li>Gérer l’abonnement des écoles : commandes et factures d’abonnement (par l’éditeur).</li>
          <li>Respecter les obligations légales, notamment comptables.</li>
        </ul>
        <p className="text-sm">Les bases juridiques sont l’exécution du service demandé par l’école, l’intérêt légitime de sécurité, les obligations légales et, lorsque la loi l’exige, le consentement (par exemple pour la photo d’un élève). <Verify /></p>
      </Section>

      <Section title="4. Durées de conservation">
        <div className="overflow-x-auto">
          <table className="w-full border text-left text-sm">
            <thead className="bg-slate-100"><tr><th className="p-2">Données</th><th className="p-2">Durée</th></tr></thead>
            <tbody>
              {ROWS.map(([k, v]) => (<tr key={k} className="border-t"><td className="p-2">{k}</td><td className="p-2">{v}</td></tr>))}
            </tbody>
          </table>
        </div>
        <p className="text-sm">
          À l’issue de ces durées, les données sont supprimées ou rendues anonymes. Précision : l’enregistrement d’une session est conservé {RETENTION.sessions.label} ; une session de connexion, elle, expire automatiquement au bout de 8 heures. Les copies de sauvegarde chiffrées suivent leur propre rotation : <Todo>durée de conservation des sauvegardes</Todo>.
        </p>
      </Section>

      <Section title="5. Qui peut accéder aux données">
        <ul className="list-disc space-y-1 pl-6">
          <li>Le personnel et les utilisateurs de l’école, uniquement selon leur rôle et les modules compris dans l’abonnement.</li>
          <li>L’éditeur, pour l’administration technique, la sécurité et l’assistance.</li>
          <li>L’hébergeur : <Todo>nom de l’hébergeur, pays, sauvegardes</Todo>.</li>
        </ul>
        <p>
          Aucune passerelle SMS, e-mail ou paiement tierce n’est branchée pour l’instant. Des messages SMS destinés aux parents peuvent être préparés dans l’application, mais ils ne sont transmis à aucun opérateur tant qu’une passerelle n’est pas branchée. Si une passerelle est branchée plus tard, cette politique sera mise à jour avant son utilisation.
        </p>
        <p>Les données ne sont ni vendues, ni utilisées pour de la publicité.</p>
      </Section>

      <Section title="6. Hébergement et transferts">
        <ul className="list-disc space-y-1 pl-6">
          <li>Aujourd’hui : serveur de développement, situé en Côte d’Ivoire.</li>
          <li>En production : <Todo>nom de l’hébergeur, pays, sauvegardes</Todo>. Pays d’hébergement : <Todo>pays</Todo>.</li>
        </ul>
        <p>Si le serveur est hors de Côte d’Ivoire, les données peuvent être transférées avec les garanties prévues par la loi ivoirienne n°2013-450.</p>
      </Section>

      <Section title="7. Sécurité">
        <ul className="list-disc space-y-1 pl-6">
          <li>Mots de passe conservés sous forme de condensat irréversible.</li>
          <li>Sessions enregistrées côté serveur, révocables à tout moment.</li>
          <li>Limitation du nombre de tentatives de connexion.</li>
          <li>Cloisonnement des données : une école ne voit jamais les données d’une autre école.</li>
          <li>Droits d’accès par rôle et journal d’audit des actions.</li>
          <li>Sauvegardes chiffrées.</li>
        </ul>
        <p>En cas d’incident de sécurité touchant des données personnelles, l’éditeur en informe sans délai les écoles concernées.</p>
      </Section>

      <Section title="8. Cookies">
        <p>La plateforme utilise un seul cookie, strictement technique (<code>smp_session</code>), nécessaire pour rester connecté. Il n’est pas lisible par les scripts de la page et dure 8 heures. Aucun traceur publicitaire ni outil de mesure d’audience n’est utilisé.</p>
      </Section>

      <Section title="9. Vos droits">
        <p>Vous pouvez demander l’accès à vos données, leur rectification, leur suppression, ou vous opposer à leur traitement.</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Envoyez votre demande à <Mail name="privacy" />. Réponse sous 30 jours.</li>
          <li>Pour toute autre question : <Mail name="contact" />.</li>
          <li>Si votre demande concerne un élève, un parent ou un enseignant, elle est traitée par l’école concernée, qui en est responsable. Nous la lui transmettons si vous nous l’écrivez.</li>
          <li>Vous pouvez aussi saisir l’ARTCI (Autorité de régulation des télécommunications/TIC de Côte d’Ivoire), autorité de protection des données.</li>
        </ul>
        <p className="text-sm">Certaines données doivent être conservées malgré une demande de suppression lorsque la loi l’impose (par exemple les pièces financières).</p>
      </Section>

      <Section title="10. Modèle de mention pour les écoles">
        <p className="text-sm">Chaque école peut copier ce texte, remplacer les champs en bleu par ses propres informations, puis l’afficher à ses élèves, parents et enseignants.</p>
        <div className="space-y-2 rounded border bg-white p-4">
          <p className="font-semibold">Protection de vos données — <SchoolField>NOM DE L’ÉCOLE</SchoolField></p>
          <p>
            <SchoolField>NOM DE L’ÉCOLE</SchoolField>, <SchoolField>ADRESSE DE L’ÉCOLE</SchoolField>, est responsable des données personnelles de ses élèves, de leurs parents ou tuteurs, de ses enseignants et de son personnel. Ces données servent à la gestion de la scolarité (inscription, notes, bulletins, absences, discipline) et à la gestion financière de l’école.
          </p>
          <p>
            Elles sont enregistrées sur la plateforme School Manager Pro, dont l’éditeur agit pour le compte de l’école. Elles sont conservées selon les durées de la politique de confidentialité de la plateforme, par exemple {RETENTION.schoolRecords.label} pour le dossier scolaire et les notes.
          </p>
          <p>
            Pour exercer vos droits d’accès, de rectification, d’opposition ou de suppression, écrivez à : <SchoolField>E-MAIL DE L’ÉCOLE</SchoolField>.
          </p>
        </div>
      </Section>

      <Section title="11. Modifications">
        <p>Cette politique peut évoluer, notamment lors de l’ajout d’un hébergeur ou d’un service tiers. La date de mise à jour figure en haut de la page.</p>
      </Section>
    </LegalPage>
  );
}
