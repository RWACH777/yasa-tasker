import { LegalSection, SUPPORT_EMAIL } from "@/app/components/LegalPage";

export const introFr = (
  <p>
    Votre vie privée compte pour nous. Cette page explique simplement quelles informations YASA Tasker collecte,
    pourquoi, et comment nous les protégeons.
  </p>
);

export const sectionsFr: LegalSection[] = [
  {
    id: "what-we-collect",
    title: "Informations collectées",
    body: (
      <>
        <p>Nous collectons uniquement ce dont YASA Tasker a besoin pour fonctionner :</p>
        <ul>
          <li><b>Compte Pi Network</b> — votre nom d'utilisateur et votre identifiant Pi, transmis par Pi Network lors de la connexion.</li>
          <li><b>Adresse du portefeuille</b> — votre adresse Pi Wallet, si vous l'autorisez à la connexion ou l'ajoutez dans votre profil, pour que l'on puisse vous payer.</li>
          <li><b>Profil</b> — votre nom affiché, votre photo, vos notes et vos tâches terminées.</li>
          <li><b>Activité</b> — les tâches que vous publiez, vos candidatures, vos messages et fichiers partagés, vos notes et avis.</li>
          <li><b>Paiements</b> — les identifiants de transaction et montants des paiements Pi effectués via l'application.</li>
          <li><b>Avis</b> — les réponses que vous choisissez de donner à notre court questionnaire.</li>
          <li><b>Données techniques</b> — votre statut en ligne et les journaux nécessaires à la sécurité et au bon fonctionnement du service.</li>
        </ul>
        <p>Nous ne demandons jamais votre phrase secrète Pi, et nous ne la voyons ni ne la stockons jamais.</p>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "Utilisation des informations",
    body: (
      <ul>
        <li>Créer votre compte et vous garder connecté.</li>
        <li>Afficher les tâches, mettre en relation donneurs d'ordre et freelances, et vous permettre de discuter.</li>
        <li>Vérifier les paiements Pi entre utilisateurs sur la blockchain Pi.</li>
        <li>Afficher les notes pour que chacun puisse se faire confiance.</li>
        <li>Vous envoyer des notifications sur vos tâches et vos messages.</li>
        <li>Prévenir la fraude et les abus, et améliorer l'application grâce à vos avis.</li>
      </ul>
    ),
  },
  {
    id: "who-sees",
    title: "Qui peut voir vos informations",
    body: (
      <>
        <ul>
          <li><b>Les autres utilisateurs</b> voient votre nom affiché, votre photo, vos notes, vos avis et les tâches que vous publiez.</li>
          <li><b>Vos discussions</b> ne sont visibles que par vous et votre interlocuteur.</li>
          <li><b>Votre adresse de portefeuille</b> n'est montrée qu'au donneur d'ordre qui doit vous payer pour une tâche qui vous a été attribuée. Elle est stockée chiffrée.</li>
          <li><b>Votre identifiant Pi et l'e-mail de votre compte</b> ne sont jamais montrés aux autres utilisateurs.</li>
          <li><b>Les administrateurs de YASA Tasker</b> peuvent consulter les informations utiles pour régler un litige ou un signalement d'abus.</li>
        </ul>
        <p>Nous ne vendons pas vos données personnelles et ne les utilisons pas à des fins publicitaires.</p>
      </>
    ),
  },
  {
    id: "services",
    title: "Services sur lesquels nous nous appuyons",
    body: (
      <>
        <p>Pour faire fonctionner l'application, nous utilisons des prestataires de confiance qui traitent des données pour notre compte :</p>
        <ul>
          <li><b>Pi Network</b> — connexion et paiements.</li>
          <li><b>Supabase</b> — base de données et comptes sécurisés.</li>
          <li><b>Vercel</b> — hébergement de l'application.</li>
          <li><b>Cloudflare</b> — stockage des fichiers partagés dans les discussions.</li>
          <li><b>Resend</b> — envoi des avis par e-mail à notre équipe.</li>
        </ul>
        <p>
          Les fichiers envoyés dans une discussion sont stockés avec un lien privé et difficile à deviner. Toute personne
          disposant de ce lien exact peut ouvrir le fichier : ne partagez des fichiers qu'avec des personnes de confiance.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Protection de vos données",
    body: (
      <ul>
        <li>Toutes les connexions à YASA Tasker sont chiffrées (HTTPS).</li>
        <li>Des règles d'accès garantissent que chaque utilisateur n'accède qu'à ce qu'il est autorisé à voir.</li>
        <li>Les adresses de portefeuille saisies sont chiffrées avant d'être enregistrées.</li>
        <li>Les actions sensibles, comme les paiements, sont vérifiées sur notre serveur, jamais uniquement dans votre navigateur.</li>
      </ul>
    ),
  },
  {
    id: "retention",
    title: "Durée de conservation",
    body: (
      <p>
        Nous conservons vos informations tant que votre compte est actif. Les paiements et les notes peuvent être
        conservés plus longtemps si nécessaire pour régler un litige ou prévenir la fraude. Lorsque vous demandez la
        suppression de votre compte, nous supprimons ou anonymisons vos données personnelles sous 30 jours, sauf
        obligation légale de les conserver.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "Vos choix et vos droits",
    body: (
      <>
        <ul>
          <li>Modifiez à tout moment votre nom affiché, votre photo ou votre adresse de portefeuille dans votre profil.</li>
          <li>Supprimez des conversations depuis votre liste de messages.</li>
          <li>Demandez-nous une copie de vos données, leur correction ou la suppression de votre compte.</li>
        </ul>
        <p>
          Pour toute demande, écrivez-nous à <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> depuis l'adresse à
          laquelle vous souhaitez une réponse, en indiquant votre nom d'utilisateur Pi.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Mineurs",
    body: <p>YASA Tasker n'est pas destiné aux moins de 18 ans. Nous ne collectons pas sciemment d'informations concernant des mineurs.</p>,
  },
  {
    id: "changes",
    title: "Modifications de cette politique",
    body: (
      <p>
        Nous pouvons mettre à jour cette politique à mesure que l'application évolue, par exemple lors de l'arrivée des
        paiements par contrat intelligent. La nouvelle date apparaîtra en haut de cette page et nous vous informerons des
        changements importants dans l'application.
      </p>
    ),
  },
];
