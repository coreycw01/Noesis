import Link from 'next/link';
import { LegalPage } from '@/components/LegalPage';
import { SupportContact } from '@/components/SupportContact';
import { SUPPORT_CONTACT } from '@/lib/support-contact';
import '../public.css';

export const metadata = { title: 'Delete Your Account | Noesis' };

export default function AccountDeletionPage() {
  return (
    <LegalPage
      eyebrow="Account control"
      effective="December 25, 2026"
      title="Delete your Noesis account"
      summary="Account deletion is available inside Noesis and removes your account together with its workspace."
    >
      <section>
        <h2>Delete from the app</h2>
        <ol className="space-y-2">
          <li>Sign in to the Noesis account you want to delete.</li>
          <li>Open <strong>Settings</strong>, then <strong>Account</strong>.</li>
          <li>Select <strong>Delete account and workspace</strong>.</li>
          <li>Review the warning and confirm deletion.</li>
        </ol>
        <Link href="/settings/" className="mt-5 inline-flex min-h-11 items-center rounded-full border border-accent bg-accent px-5 noesis-eyebrow !text-accent-foreground !no-underline">
          Open account settings
        </Link>
      </section>
      <section>
        <h2>What is deleted</h2>
        <p>Your sign-in account and everything in your workspace: sources, annotations, concepts, inquiries, positions, works, practices, links, settings and history.</p>
        <p>Your public pages, uploaded files, usage counts and any reports you sent are deleted too. Backups held by Google expire on its own schedule and cannot be recovered through Noesis.</p>
      </section>
      <section>
        <h2>If you cannot sign in</h2>
        <p>To ask for deletion, <SupportContact />. {SUPPORT_CONTACT ? 'Write from the email address the account uses. Do not' : 'Do not post your email address,'}{SUPPORT_CONTACT ? ' send' : ''} passwords, sign-in codes or private workspace content.</p>
      </section>
    </LegalPage>
  );
}
