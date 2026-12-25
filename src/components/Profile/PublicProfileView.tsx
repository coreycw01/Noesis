import { Badge } from '@/components/ui/badge';
import { NOESIS_ICONS } from '@/lib/noesis-icons';
import { publicProfileSections } from '@/lib/public-profile';
import { publicProfileAccent, publicProfileHeading } from '@/lib/public-profile-theme';
import type { PublicProfileSnapshot } from '@/lib/types';

export type ProfileDestination = { kind: 'atlas' | 'artifact'; title: string; href: string };

export function PublicProfileView({ profile, destinations, example, inset, report }: {
  profile: PublicProfileSnapshot;
  destinations: ProfileDestination[];
  example?: boolean;
  report?: React.ReactNode;
  /* Shown inside another page, as the owner's preview of it. The page is the
     same page; only the element changes, because a document has one main. */
  inset?: boolean;
}) {
  const sections = publicProfileSections(profile, formatPublicDate);
  const displayName = profile.displayName?.trim() || 'Noesis profile';
  const Frame = inset ? 'div' : 'main';
  return (
    <Frame
      // The owner's accent and heading face, not the visitor's: a profile
      // should look like the room its author works in.
      data-noesis-theme={publicProfileAccent(profile.themeAccent)}
      data-noesis-heading={publicProfileHeading(profile.themeHeading)}
      className={`bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8 ${inset ? '' : 'min-h-screen'}`}
    >
      <div className="mx-auto max-w-5xl">
        <PublicHeader example={example} />
        <section className="flex flex-col gap-5 py-9 sm:flex-row sm:items-start sm:py-12">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card text-3xl font-semibold">
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            ) : displayName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 max-w-3xl break-words">
            <h1 className="font-headline text-4xl font-semibold [font-style:var(--heading-style,italic)] sm:text-5xl">{displayName}</h1>
            {profile.bio && <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{profile.bio}</p>}
            {(profile.currentSeason || Boolean(profile.themes?.length)) && <div className="mt-4 flex flex-wrap gap-2">
              {profile.currentSeason && <Badge variant="outline" className="rounded-full">{profile.currentSeason}</Badge>}
              {profile.themes?.slice(0, 5).map((theme) => <Badge key={theme} variant="secondary" className="rounded-full">{theme}</Badge>)}
            </div>}
          </div>
        </section>

        {/* Two cards side by side gave the ground someone stands on and the
            things they reach for the same weight and the same shape. The
            Atlas is one plate the size of a door; the artifacts are struck
            pins, one for each, below a rule. */}
        <PublishedWork destinations={destinations} />

        {(profile.philosophyName || profile.philosophyStatement) && (
          <section className="mb-7 rounded-2xl border border-border bg-card p-5">
            <h2 className="font-headline text-2xl font-semibold [font-style:var(--heading-style,italic)]">{profile.philosophyName || 'Philosophy statement'}</h2>
            {profile.philosophyNameStatus === 'working' && profile.philosophyName && <p className="mt-1 text-xs text-muted-foreground">Working philosophy name</p>}
            {profile.philosophyStatement && <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{profile.philosophyStatement}</p>}
          </section>
        )}

        {sections.length > 0 && <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {sections.map((section) => <PublicSection key={section.icon} {...section} />)}
        </div>}

        <footer className="mt-10 border-t border-border/70 py-6 text-xs leading-5 text-muted-foreground">
          {example ? 'This profile uses sample records.' : 'The owner chose what to publish on this profile.'}
          {report}
        </footer>
      </div>
    </Frame>
  );
}

export function PublicHeader({ example }: { example?: boolean }) {
  return (
    <header className="flex items-center gap-3 border-b border-border/70 pb-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/noesis-brand-mark.webp" alt="" width={40} height={40} className="size-10 rounded-xl object-contain" />
      <div>
        <div className="font-headline text-xl font-semibold [font-style:var(--heading-style,italic)]">Noesis</div>
        {example && <div className="text-xs text-muted-foreground">Sample public profile</div>}
      </div>
    </header>
  );
}

/** A number from a string, so a pin's rotation is the artifact's own. */
function seeded(text: string) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 360);
}

function PublishedWork({ destinations }: { destinations: ProfileDestination[] }) {
  const atlases = destinations.filter((entry) => entry.kind === 'atlas');
  const artifacts = destinations.filter((entry) => entry.kind === 'artifact');
  const AtlasIcon = NOESIS_ICONS.atlas;
  return (
    <div className="mb-10">
      <section aria-label="Atlas" className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <span aria-hidden="true" className="grid size-28 shrink-0 place-items-center rounded-2xl border border-border bg-card text-accent shadow-sm">
          <AtlasIcon className="size-12" />
        </span>
        <div className="min-w-0">
          <h2 className="font-headline text-3xl font-semibold [font-style:var(--heading-style,italic)]">Atlas</h2>
          <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
            The ground: what this person knows, and how it is joined up.
          </p>
          {atlases.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {atlases.map(({ title, href }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-4 text-sm transition-colors hover:border-foreground/40"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-muted-foreground">No Atlas has been published.</p>}
        </div>
      </section>

      <div aria-hidden="true" className="mt-8 h-px bg-gradient-to-r from-transparent via-border to-transparent" />

      <section aria-label="Artifacts" className="mt-8">
        <h2 className="font-headline text-3xl font-semibold [font-style:var(--heading-style,italic)]">Artifacts</h2>
        <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
          The sky: what this person has struck from what they know.
        </p>
        {artifacts.length ? (
          <ul className="mt-5 flex flex-wrap gap-6">
            {artifacts.map(({ title, href }) => (
              <li key={href}>
                <a href={href} className="group grid w-32 justify-items-center gap-2 text-center">
                  <span
                    aria-hidden="true"
                    className="grid size-24 place-items-center rounded-full border border-[#C4A66E]/45 bg-card p-3 text-[#C4A66E] transition-transform duration-200 group-hover:-translate-y-0.5"
                  >
                    <svg viewBox="0 0 64 64" className="size-full" style={{ transform: `rotate(${seeded(title)}deg)` }}>
                      <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" strokeOpacity=".4" strokeWidth="1.1" />
                      <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="1.1" strokeDasharray="3 4" />
                      <polygon points="32,12 50,42 14,42" fill="none" stroke="currentColor" strokeWidth="1.2" />
                      <circle cx="32" cy="32" r="2.6" fill="currentColor" />
                    </svg>
                  </span>
                  <span className="text-sm leading-tight [overflow-wrap:anywhere]">{title}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-sm text-muted-foreground">No Artifacts have been published.</p>}
      </section>
    </div>
  );
}

function PublicSection({ icon, label, items }: ReturnType<typeof publicProfileSections>[number]) {
  const Icon = NOESIS_ICONS[icon];
  return (
    <section className="min-w-0 border-t border-border pt-4" aria-label={label}>
      <div className="flex items-center gap-2">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-headline text-xl font-semibold [font-style:var(--heading-style,italic)]">{label}</h2>
      </div>
      <ul className="mt-2 divide-y divide-border/60">
        {items.map((item) => (
          <li key={item.id} className="break-words py-3">
            <h3 className="text-sm font-medium leading-6">{item.label}</h3>
            {item.detail && <p className="mt-1 text-sm leading-5 text-muted-foreground">{item.detail}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PublicState({ title, body }: { title: string; body: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <div className="max-w-md text-center">
        <h1 className="font-headline text-3xl font-semibold [font-style:var(--heading-style,italic)]">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
      </div>
    </main>
  );
}

function formatPublicDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
