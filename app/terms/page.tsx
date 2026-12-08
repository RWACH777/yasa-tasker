"use client";

import Link from "next/link";
import LegalPage, { LegalSection, SUPPORT_EMAIL } from "@/app/components/LegalPage";
import { getLang, tr } from "@/lib/i18n";
import { sectionsFr, introFr } from "./fr";

const sections: LegalSection[] = [
  {
    id: "about",
    title: "About YASA Tasker",
    body: (
      <p>
        YASA Tasker is a marketplace on Pi Network where people post tasks (&ldquo;taskers&rdquo;) and other people apply
        to complete them (&ldquo;freelancers&rdquo;). By signing in and using the app, you agree to these Terms and to
        our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>You must be at least 18 years old and have a valid Pi Network account.</li>
        <li>You are responsible for everything done through your account. Keep your Pi app and passphrase safe.</li>
        <li>Use one account per person, and do not pretend to be someone else.</li>
      </ul>
    ),
  },
  {
    id: "tasks",
    title: "Posting and doing tasks",
    body: (
      <ul>
        <li>Taskers must describe tasks honestly, with a clear budget in Pi.</li>
        <li>Freelancers must only apply for work they can really do, and deliver what was agreed.</li>
        <li>The agreement for each task is between the tasker and the freelancer. YASA Tasker provides the platform and is not a party to that agreement.</li>
        <li>Be respectful in chats and keep communication about the task inside the app.</li>
      </ul>
    ),
  },
  {
    id: "payments",
    title: "Payments",
    body: (
      <ul>
        <li>Payments are made in Pi, directly from the tasker&apos;s wallet to the freelancer&apos;s wallet.</li>
        <li>YASA Tasker does not hold your Pi. We verify transactions on the Pi blockchain so both sides can see a task was paid.</li>
        <li>Pi blockchain payments cannot be reversed. Always check the amount and the task before you pay.</li>
        <li>Using YASA Tasker is currently free. If we add fees in the future (for example through smart-contract payments), we will show them clearly before you pay.</li>
      </ul>
    ),
  },
  {
    id: "not-allowed",
    title: "What is not allowed",
    body: (
      <ul>
        <li>Illegal, harmful, hateful, adult or misleading tasks or content.</li>
        <li>Scams, fake payments or asking for someone&apos;s passphrase or private keys.</li>
        <li>Harassment, spam, or sharing other people&apos;s personal information.</li>
        <li>Fake reviews or ratings, or trying to manipulate them.</li>
        <li>Trying to hack, overload or misuse the app, or access other users&apos; data.</li>
      </ul>
    ),
  },
  {
    id: "content",
    title: "Your content",
    body: (
      <p>
        You own the tasks, messages, files and reviews you create. You give YASA Tasker permission to store and show them
        inside the app so the service can work. You are responsible for having the right to share anything you upload.
      </p>
    ),
  },
  {
    id: "disputes",
    title: "Ratings and disputes",
    body: (
      <ul>
        <li>After a task, both sides can rate each other. Ratings must be honest and about the task.</li>
        <li>If something goes wrong, you can report a payment problem in the app. Our team will review the information available and try to help both sides reach a fair outcome.</li>
        <li>Because payments are made directly on the Pi blockchain, we cannot guarantee that money is returned.</li>
      </ul>
    ),
  },
  {
    id: "suspension",
    title: "Suspension and closing accounts",
    body: (
      <p>
        We may limit, suspend or close accounts that break these Terms or put other users at risk. You can stop using the
        app at any time and ask us to delete your account by emailing{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Disclaimer and liability",
    body: (
      <>
        <p>
          YASA Tasker is provided &ldquo;as is&rdquo;. We work hard to keep it safe and available, but we cannot promise
          it will always be error-free or uninterrupted. We are not responsible for the quality of work, the behaviour of
          users, or losses caused by Pi Network, the Pi blockchain or your own wallet.
        </p>
        <p>To the extent allowed by law, our total liability to you is limited to the fees you paid to YASA Tasker, if any.</p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    body: (
      <p>
        We may update these Terms as the app grows. We will show the new date at the top of this page and tell you in the
        app about important changes. If you keep using YASA Tasker after a change, you accept the updated Terms.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      active="terms"
      title={tr("Terms of Use")}
      intro={getLang() === "fr" ? introFr : <p>The simple rules that keep YASA Tasker fair and safe for everyone. Please read them before you post or apply for a task.</p>}
      sections={getLang() === "fr" ? sectionsFr : sections}
    />
  );
}
