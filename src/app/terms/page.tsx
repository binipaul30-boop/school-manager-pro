import Link from "next/link";
import { LegalPage, Mail, Section, Todo, Verify } from "@/components/legal";
import { RETENTION } from "@/lib/retention";

export const metadata = { title: "Conditions d’utilisation — School Manager Pro" };

export default function Terms() {
  return (
    <LegalPage title="Conditions d’utilisation">
      <Section title="1. Objet">
        <p>Ces conditions encadrent l’utilisation de la plateforme School Manager Pro (gestion de la scolarité, des notes, des finances et de la vie scolaire) par les établissements clients et leurs utilisateurs. En vous connectant, vous les acceptez.</p>
      </Section>

      <Section title="2. Éditeur">
        <p><Todo>nom de l’entreprise ou de l’éditeur</Todo>, Abidjan, Côte d’Ivoire. Contact : <Mail name="contact" />.</p>
      </Section>

      <Section title="3. Comptes et accès">
        <ul className="list-disc space-y-1 pl-6">
          <li>Les comptes sont créés par l’administration de l’établissement, qui choisit le rôle de chaque utilisateur.</li>
          <li>Chaque compte est personnel. Le mot de passe est confidentiel et ne doit jamais être partagé.</li>
          <li>L’utilisateur signale sans délai toute perte d’accès ou tout usage suspect de son compte.</li>
          <li>Les modules disponibles dépendent du forfait de l’établissement.</li>
        </ul>
      </Section>

      <Section title="4. Responsabilités de l’école">
        <p className="rounded border-2 border-navy-700 bg-sky-100 p-3 font-semibold">« Chaque école est responsable de ses élèves »</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>L’école est responsable des données qu’elle saisit sur ses élèves, leurs parents, ses enseignants et son personnel, et de leur exactitude.</li>
          <li>Elle informe les personnes concernées, obtient les autorisations nécessaires (par exemple pour la photo d’un élève mineur) et répond à leurs demandes de droits.</li>
          <li>Elle attribue les rôles avec discernement : chaque utilisateur ne reçoit que les accès utiles à sa mission.</li>
        </ul>
      </Section>

      <Section title="5. Usage acceptable">
        <p>Il est interdit de tenter d’accéder aux données d’un autre établissement, de contourner les protections de la plateforme, de la perturber, ou de l’utiliser à des fins contraires à la loi.</p>
      </Section>

      <Section title="6. Abonnement et paiement">
        <ul className="list-disc space-y-1 pl-6">
          <li>L’accès est ouvert pour une période d’essai, puis par abonnement mensuel selon le forfait choisi, en FCFA.</li>
          <li>L’établissement commande son forfait dans l’application, puis règle en communiquant la référence de la commande. Aucun paiement en ligne n’est branché pour l’instant.</li>
          <li>À l’échéance, après une éventuelle période de grâce, l’accès est suspendu. La suspension seule ne supprime aucune donnée.</li>
        </ul>
      </Section>

      <Section title="7. Suspension, résiliation et données">
        <p>
          Si l’établissement est suspendu ou résilié, l’éditeur lui restitue ses données, puis les supprime sous {RETENTION.closedSchool.label}. <Todo>point de départ du délai de suppression et format de restitution des données</Todo>
        </p>
        <p>L’éditeur peut aussi suspendre un compte ou un établissement en cas d’usage contraire à ces conditions ou de risque pour la sécurité.</p>
      </Section>

      <Section title="8. Disponibilité">
        <p>L’éditeur met en œuvre des moyens raisonnables pour que le service soit disponible et sauvegardé, sans garantie d’une disponibilité continue. <Todo>engagement de disponibilité éventuel</Todo></p>
      </Section>

      <Section title="9. Propriété intellectuelle">
        <p>La plateforme, son code et sa documentation restent la propriété de l’éditeur. L’établissement conserve tous ses droits sur ses propres données et contenus.</p>
      </Section>

      <Section title="10. Responsabilité">
        <p>L’éditeur n’est pas responsable des dommages résultant d’une saisie erronée, d’un mauvais usage des comptes par l’établissement ou de circonstances hors de son contrôle. Sa responsabilité est limitée dans la mesure permise par la loi. <Verify /></p>
      </Section>

      <Section title="11. Données personnelles">
        <p>Le traitement des données personnelles est décrit dans la <Link href="/privacy-policy" className="underline">politique de confidentialité</Link>. Les demandes de droits s’adressent à <Mail name="privacy" />, avec une réponse sous 30 jours.</p>
      </Section>

      <Section title="12. Droit applicable">
        <p>Ces conditions sont soumises au droit ivoirien. En cas de litige, et à défaut d’accord amiable, les tribunaux d’Abidjan sont compétents. <Verify /></p>
      </Section>

      <Section title="13. Modifications">
        <p>L’éditeur peut modifier ces conditions. La date de mise à jour figure en haut de la page.</p>
      </Section>
    </LegalPage>
  );
}
