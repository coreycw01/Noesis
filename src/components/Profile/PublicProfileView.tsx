import { Badge } from '@/components/ui/badge';
import { NOESIS_ICONS } from '@/lib/noesis-icons';
import { publicProfileSections } from '@/lib/public-profile';
import type { PublicProfileSnapshot } from '@/lib/types';

export type ProfileDestination = { kind: 'atlas' | 'artifact'; title: string; href: string };

export function PublicProfileView({ profile, destinations, example }: {
  profile: PublicProfileSnapshot;
  destinations: ProfileDestination[];
  example?: boolean;
}) {
  const sections = publicProfileSections(profile, formatPublicDate);
  const displayName = profile.displayName?.trim() || 'Noesis profile';
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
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
            <h1 className="font-headline text-4xl font-semibold italic sm:text-5xl">{displayName}</h1>
            {profile.bio && <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{profile.bio}</p>}
            {(profile.currentSeason || Boolean(profile.themes?.length)) && <div className="mt-4 flex flex-wrap gap-2">
              {profile.currentSeason && <Badge variant="outline" className="rounded-full">{profile.currentSeason}</Badge>}
              {profile.themes?.slice(0, 5).map((theme) => <Badge key={theme} variant="secondary" className="rounded-full">{theme}</Badge>)}
            </div>}
          </div>
        </section>

        <div className="mb-9 grid gap-4 sm:grid-cols-2">
          <DestinationGroup kind="atlas" title="Atlas" description="Explore the ideas and connections shaping this person's thinking." empty="No Atlas has been published." destinations={destinations} />
          <DestinationGroup kind="artifact" title="Artifacts" description="Explore compositions the owner built from selected records." empty="No Artifacts have been published." destinations={destinations} />
        </div>

        {(profile.philosophyName || profile.philosophyStatement) && (
          <section className="mb-7 rounded-2xl border border-border bg-card p-5">
            <h2 className="font-headline text-2xl font-semibold italic">{profile.philosophyName || 'Philosophy statement'}</h2>
            {profile.philosophyNameStatus === 'working' && profile.philosophyName && <p className="mt-1 text-xs text-muted-foreground">Working philosophy name</p>}
            {profile.philosophyStatement && <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{profile.philosophyStatement}</p>}
          </section>
        )}

        {sections.length > 0 && <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {sections.map((section) => <PublicSection key={section.icon} {...section} />)}
        </div>}

        <footer className="mt-10 border-t border-border/70 py-6 text-xs leading-5 text-muted-foreground">
          {example ? 'This profile uses sample records.' : 'The owner chose what to publish on this profile.'}
        </footer>
      </div>
    </main>
  );
}

export function PublicHeader({ example }: { example?: boolean }) {
  return (
    <header className="flex items-center gap-3 border-b border-border/70 pb-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/noesis-brand-mark.webp" alt="" width={40} height={40} className="size-10 rounded-xl object-contain" />
      <div>
        <div className="font-headline text-xl font-semibold italic">Noesis</div>
        {example && <div className="text-xs text-muted-foreground">Sample public profile</div>}
      </div>
    </header>
  );
}

function DestinationGroup({ kind, title, description, empty, destinations }: {
  kind: ProfileDestination['kind']; title: string; description: string; empty: string; destinations: ProfileDestination[];
}) {
  const Icon = kind === 'atlas' ? NOESIS_ICONS.atlas : NOESIS_ICONS.connection;
  const entries = destinations.filter((entry) => entry.kind === kind);
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-card p-5" aria-label={title}>
      <div className="flex items-center gap-2">
        <Icon className="size-5 shrink-0 text-accent" aria-hidden="true" />
        <h2 className="font-headline text-2xl font-semibold italic">{title}</h2>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
      {entries.length ? <ul className="mt-2 divide-y divide-border/60">
        {entries.map(({ title: name, href }) => (
          <li key={href}>
            <a href={href} className="flex min-h-11 items-center break-words rounded-sm text-sm font-medium text-accent underline-offset-4 hover:underline">{name}</a>
          </li>
        ))}
      </ul> : <p className="mt-3 text-sm text-muted-foreground">{empty}</p>}
    </section>
  );
}

function PublicSection({ icon, label, items }: ReturnType<typeof publicProfileSections>[number]) {
  const Icon = NOESIS_ICONS[icon];
  return (
    <section className="min-w-0 border-t border-border pt-4" aria-label={label}>
      <div className="flex items-center gap-2">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-headline text-xl font-semibold italic">{label}</h2>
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
        <h1 className="font-headline text-3xl font-semibold italic">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
      </div>
    </main>
  );
}

function formatPublicDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
