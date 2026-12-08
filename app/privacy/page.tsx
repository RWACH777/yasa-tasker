"use client";

import LegalPage, { LegalSection, SUPPORT_EMAIL } from "@/app/components/LegalPage";
import { getLang, tr } from "@/lib/i18n";
import { sectionsFr, introFr } from "./fr";

const sections: LegalSection[] = [
  {
    id: "what-we-collect",
    title: "Information we collect",
    body: (
      <>
        <p>We only collect what YASA Tasker needs to work:</p>
        <ul>
          <li><b>Pi Network account</b> — your Pi username and Pi user ID, shared by Pi Network when you sign in.</li>
          <li><b>Wallet address</b> — your Pi wallet address, if you allow it at sign-in or add it in your profile, so taskers can pay you.</li>
          <li><b>Profile</b> — your display name, profile picture, ratings and completed tasks.</li>
          <li><b>Activity</b> — tasks you post, applications you send, chat messages and files you share, ratings and reviews.</li>
          <li><b>Payments</b> — transaction IDs and amounts of Pi payments made through the app.</li>
          <li><b>Feedback</b> — answers you choose to give in our short feedback questionnaire.</li>
          <li><b>Technical data</b> — whether you are online, and basic logs needed to keep the service secure and working.</li>
        </ul>
        <p>We never ask for your Pi passphrase, and we never see or store it.</p>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How we use it",
    body: (
      <ul>
        <li>To create your account and keep you signed in.</li>
        <li>To show tasks, connect taskers with freelancers and let you chat.</li>
        <li>To verify Pi payments between users on the Pi blockchain.</li>
        <li>To show ratings so people can trust each other.</li>
        <li>To send you in-app notifications about your tasks and messages.</li>
        <li>To prevent fraud and abuse, and to improve the app using your feedback.</li>
      </ul>
    ),
  },
  {
    id: "who-sees",
    title: "Who can see your information",
    body: (
      <>
        <ul>
          <li><b>Other users</b> can see your display name, profile picture, ratings, reviews and the tasks you post.</li>
          <li><b>Your chats</b> are visible only to you and the person you are chatting with.</li>
          <li><b>Your wallet address</b> is shown only to the tasker who has to pay you for a task you were approved for. It is stored encrypted.</li>
          <li><b>Your Pi user ID and account email</b> are never shown to other users.</li>
          <li><b>YASA Tasker admins</b> may review relevant information to resolve disputes or reports of abuse.</li>
        </ul>
        <p>We do not sell your personal information, and we do not use it for advertising.</p>
      </>
    ),
  },
  {
    id: "services",
    title: "Services we rely on",
    body: (
      <>
        <p>To run the app, we use trusted providers that process data on our behalf:</p>
        <ul>
          <li><b>Pi Network</b> — sign-in and payments.</li>
          <li><b>Supabase</b> — secure database and accounts.</li>
          <li><b>Vercel</b> — hosting of the app.</li>
          <li><b>Cloudflare</b> — storage of files you share in chats.</li>
          <li><b>Resend</b> — delivering feedback emails to our team.</li>
        </ul>
        <p>
          Files you send in a chat are stored with a private, hard-to-guess link. Anyone who has that exact link can open
          the file, so only share files with people you trust.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "How we protect your data",
    body: (
      <ul>
        <li>All connections to YASA Tasker are encrypted (HTTPS).</li>
        <li>Database access rules make sure each user can only reach what they are allowed to see.</li>
        <li>Wallet addresses you enter are encrypted before they are saved.</li>
        <li>Sensitive actions such as payments are checked on our server, never only in your browser.</li>
      </ul>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <p>
        We keep your information while your account is active. Payment and rating records may be kept longer where
        needed to resolve disputes or prevent fraud. When you ask us to delete your account, we delete or anonymise your
        personal information within 30 days, except where we must keep it for legal reasons.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "Your choices and rights",
    body: (
      <>
        <ul>
          <li>Change your display name, profile picture or wallet address at any time in your profile.</li>
          <li>Delete chat conversations from your messages list.</li>
          <li>Ask us for a copy of your data, to correct it, or to delete your account.</li>
        </ul>
        <p>
          To make a request, email us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address you want
          us to reply to, and include your Pi username.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: <p>YASA Tasker is not intended for anyone under 18. We do not knowingly collect information from children.</p>,
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We may update this policy as the app grows, for example when we introduce smart-contract payments. We will show
        the new date at the top of this page and let you know in the app about important changes.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      active="privacy"
      title={tr("Privacy Policy")}
      intro={getLang() === "fr" ? introFr : 
        <p>
          Your privacy matters to us. This page explains in plain words what information YASA Tasker collects, why, and
          how we keep it safe.
        </p>
      }
      sections={getLang() === "fr" ? sectionsFr : sections}
    />
  );
}
