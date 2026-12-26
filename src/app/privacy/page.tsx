import { LegalPage } from '@/components/LegalPage';
import { SupportContact } from '@/components/SupportContact';
import { removesExpiredDeletedText } from '@/lib/deleted-text-policy';
import { SUPPORT_CONTACT } from '@/lib/support-contact';
import '../public.css';

export const metadata = { title: 'Privacy Policy | Noesis' };

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      effective="December 25, 2026"
      title="Privacy Policy"
      summary="What Noesis stores, who processes it, how long it is kept, and how to remove it."
    >
      <section>
        <h2>Who runs Noesis</h2>
        <p>Noesis is run by {SUPPORT_CONTACT.name}. For privacy questions, <SupportContact />.</p>
      </section>
      <section>
        <h2>What Noesis stores</h2>
        <ul>
          <li><strong>Account details:</strong> your email address, and a name and picture if you add them or sign in with Google.</li>
          <li><strong>Your workspace:</strong> the sources, annotations, concepts, inquiries, positions, works, practices, links, photos, settings and history you save.</li>
          <li><strong>Usage counts:</strong> how many requests you make, to enforce limits. If you report a page without signing in, this uses a scrambled form of your internet address.</li>
          <li><strong>Reports you send:</strong> the reason, your note, and the AI response or page link you report.</li>
        </ul>
        <p>Noesis does not show ads and does not sell personal information.</p>
      </section>
      <section>
        <h2>Who processes it</h2>
        <ul>
          <li><strong>Google Firebase and Google Cloud</strong> provide sign-in, database, file storage, hosting, fonts and abuse protection.</li>
          <li><strong>Google Gemini</strong> receives text only when you ask for AI help. It gets your request and the excerpts chosen for that request, not your whole workspace. You can turn AI off in Settings.</li>
          <li><strong>Notion</strong> receives workspace records only if a Notion connection is set up for your account and you start a sync.</li>
          <li><strong>Book, paper, video and web page services</strong> receive your search words or the link when you look up a source. These include Google Books, YouTube, Open Library, Internet Archive, Crossref, OpenAlex, TMDB and Apple iTunes.</li>
        </ul>
      </section>
      <section>
        <h2>Camera, microphone and this device</h2>
        <p>The camera and microphone are used only when you add a photo or dictate. Dictation uses your browser or device speech service, which may process audio on its own servers.</p>
        <p>While you are signed in, Noesis keeps a copy of your workspace on this device so it opens quickly. Signing out removes that copy. A draft that is unsaved in another open tab stays there until you close it. If your session ends on its own, the copy stays until you sign in and sign out, or someone else signs in.</p>
      </section>
      <section>
        <h2>What other people can see</h2>
        <p>Your workspace is private to your account. A public profile, Atlas or Artifact is visible to anyone with its link only after you publish it, and you can withdraw it at any time.</p>
      </section>
      <section>
        <h2>How long it is kept</h2>
        <ul>
          <li>Your workspace is kept until you delete items or your account.</li>
          <li>{removesExpiredDeletedText()
            ? 'Deleted items can be restored for 30 days. The next time you open Noesis after that, their text is removed from your history. Saved AI questions and answers about them, and photos or files you uploaded, stay until you delete your account.'
            : 'Deleted items can be restored for 30 days. Your private history keeps a copy of their text until you delete your account.'}</li>
          <li>Deleting your account removes your workspace, uploads, public pages, usage counts and the AI reports you sent. Reports about public pages are anonymous, so they are kept. Records you synced to Notion stay in Notion. Backups held by Google expire on its own schedule.</li>
        </ul>
        <p>You can delete your account in <a href="/settings/">Settings &gt; Account</a>, or read <a href="/account-deletion/">how to delete it without signing in</a>.</p>
      </section>
      <section>
        <h2>Security</h2>
        <p>Data is encrypted while it travels and where Google stores it. Other Noesis users cannot read or change your workspace. The person who runs Noesis can reach stored data when needed to run the service.</p>
      </section>
      <section>
        <h2>Age</h2>
        <p>Noesis is made for adults 18 and over and is not directed at anyone younger. We do not knowingly collect information from children under 13. If you believe a child has an account, tell us and we will remove it.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Export your workspace from Settings.</li>
          <li>Turn off AI and metacognition features.</li>
          <li>Delete single items or your whole account.</li>
        </ul>
      </section>
    </LegalPage>
  );
}
