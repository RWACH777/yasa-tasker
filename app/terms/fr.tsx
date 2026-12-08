import Link from "next/link";
import { LegalSection, SUPPORT_EMAIL } from "@/app/components/LegalPage";

export const introFr = (
  <p>
    Les règles simples qui rendent YASA Tasker juste et sûr pour tous. Merci de les lire avant de publier une tâche ou
    de postuler.
  </p>
);

export const sectionsFr: LegalSection[] = [
  {
    id: "about",
    title: "À propos de YASA Tasker",
    body: (
      <p>
        YASA Tasker est une place de marché sur Pi Network où des personnes publient des tâches (les « donneurs
        d'ordre ») et où d'autres postulent pour les réaliser (les « freelances »). En vous connectant et en utilisant
        l'application, vous acceptez ces Conditions ainsi que notre{" "}
        <Link href="/privacy">Politique de confidentialité</Link>.
      </p>
    ),
  },
  {
    id: "account",
    title: "Votre compte",
    body: (
      <ul>
        <li>Vous devez avoir au moins 18 ans et un compte Pi Network valide.</li>
        <li>Vous êtes responsable de tout ce qui est fait depuis votre compte. Protégez votre application Pi et votre phrase secrète.</li>
        <li>Un seul compte par personne, et ne vous faites pas passer pour quelqu'un d'autre.</li>
      </ul>
    ),
  },
  {
    id: "tasks",
    title: "Publier et réaliser des tâches",
    body: (
      <ul>
        <li>Les donneurs d'ordre décrivent leurs tâches honnêtement, avec un budget clair en Pi.</li>
        <li>Les freelances ne postulent qu'aux missions qu'ils peuvent réellement accomplir, et livrent ce qui a été convenu.</li>
        <li>L'accord concernant chaque tâche est conclu entre le donneur d'ordre et le freelance. YASA Tasker fournit la plateforme et n'est pas partie à cet accord.</li>
        <li>Restez respectueux dans les discussions et échangez au sujet de la tâche dans l'application.</li>
      </ul>
    ),
  },
  {
    id: "payments",
    title: "Paiements",
    body: (
      <ul>
        <li>Les paiements se font en Pi, directement du portefeuille du donneur d'ordre vers celui du freelance.</li>
        <li>YASA Tasker ne détient pas vos Pi. Nous vérifions les transactions sur la blockchain Pi pour que chacun puisse voir qu'une tâche a été payée.</li>
        <li>Les paiements sur la blockchain Pi sont irréversibles. Vérifiez toujours le montant et la tâche avant de payer.</li>
        <li>L'utilisation de YASA Tasker est actuellement gratuite. Si des frais sont ajoutés à l'avenir (par exemple via des paiements par contrat intelligent), ils seront clairement indiqués avant le paiement.</li>
      </ul>
    ),
  },
  {
    id: "not-allowed",
    title: "Ce qui est interdit",
    body: (
      <ul>
        <li>Les tâches ou contenus illégaux, dangereux, haineux, pour adultes ou trompeurs.</li>
        <li>Les arnaques, les faux paiements, ou le fait de demander la phrase secrète ou les clés privées de quelqu'un.</li>
        <li>Le harcèlement, le spam ou la diffusion d'informations personnelles d'autrui.</li>
        <li>Les faux avis ou fausses notes, ou toute tentative de les manipuler.</li>
        <li>Toute tentative de pirater, surcharger ou détourner l'application, ou d'accéder aux données d'autres utilisateurs.</li>
      </ul>
    ),
  },
  {
    id: "content",
    title: "Votre contenu",
    body: (
      <p>
        Vous restez propriétaire des tâches, messages, fichiers et avis que vous créez. Vous autorisez YASA Tasker à les
        stocker et à les afficher dans l'application pour que le service fonctionne. Vous devez avoir le droit de
        partager tout ce que vous envoyez.
      </p>
    ),
  },
  {
    id: "disputes",
    title: "Notes et litiges",
    body: (
      <ul>
        <li>Après une tâche, chacun peut noter l'autre. Les notes doivent être honnêtes et porter sur la tâche.</li>
        <li>En cas de problème, vous pouvez signaler un incident de paiement dans l'application. Notre équipe examinera les informations disponibles et aidera les deux parties à trouver une issue équitable.</li>
        <li>Les paiements étant effectués directement sur la blockchain Pi, nous ne pouvons pas garantir le remboursement.</li>
      </ul>
    ),
  },
  {
    id: "suspension",
    title: "Suspension et fermeture de compte",
    body: (
      <p>
        Nous pouvons limiter, suspendre ou fermer les comptes qui enfreignent ces Conditions ou mettent d'autres
        utilisateurs en danger. Vous pouvez cesser d'utiliser l'application à tout moment et demander la suppression de
        votre compte en écrivant à <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation de responsabilité",
    body: (
      <>
        <p>
          YASA Tasker est fourni « en l'état ». Nous faisons tout pour qu'il reste sûr et disponible, mais nous ne pouvons
          pas garantir qu'il sera toujours exempt d'erreurs ou d'interruptions. Nous ne sommes pas responsables de la
          qualité du travail, du comportement des utilisateurs, ni des pertes liées à Pi Network, à la blockchain Pi ou à
          votre propre portefeuille.
        </p>
        <p>Dans la mesure permise par la loi, notre responsabilité totale envers vous est limitée aux frais éventuellement versés à YASA Tasker.</p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Modifications de ces Conditions",
    body: (
      <p>
        Nous pouvons mettre à jour ces Conditions à mesure que l'application évolue. La nouvelle date apparaîtra en haut
        de cette page et nous vous informerons des changements importants dans l'application. Si vous continuez à
        utiliser YASA Tasker après une modification, vous acceptez les Conditions mises à jour.
      </p>
    ),
  },
];
