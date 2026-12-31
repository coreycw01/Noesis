'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, Save } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { PublicProfileView, type ProfileDestination } from '@/components/Profile/PublicProfileView';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { LabeledField as Field } from '@/components/shared/LabeledField';
import { useToast } from '@/hooks/use-toast';
import { formatShortDate } from '@/lib/profile-portrait';
import { buildPublicProfileSnapshot, isValidPublicProfileSlug, PUBLIC_PROFILE_SECTION_LIMIT, publicProfilePickerResults, publicProfileSaveMode, publicProfileSections, publicProfileSelectedIds } from '@/lib/public-profile';
import { PUBLIC_PROFILE_ACCENTS, PUBLIC_PROFILE_HEADINGS, publicProfileAccent, publicProfileHeading } from '@/lib/public-profile-theme';
import type { Concept, Draft, Media, Practice, ProfilePrivacySettings, PublicProfileSnapshot, ThinkingEvent, UserProfile, VaultEntry } from '@/lib/types';

interface ProfilePublicPageProps {
  /** The page keeps its unsaved choices while another view is showing. */
  active: boolean;
  signedIn: boolean;
  fallbackName?: string | null;
  reviewMode: boolean;
  profile: UserProfile;
  privacy: ProfilePrivacySettings;
  identity: { themes: string[]; season: string };
  concepts: Concept[];
  positions: VaultEntry[];
  works: Draft[];
  sources: Media[];
  /** Active practices only; the others are not offered. */
  practices: Practice[];
  beliefHistory: ThinkingEvent[];
  onSavePrivacy: (privacy: ProfilePrivacySettings, snapshot: PublicProfileSnapshot, expectedVersion: { dateUpdated?: string }) => Promise<ProfilePrivacySettings>;
}

/** What a stranger sees: the page itself, large, with every choice about it beside it. */
export function ProfilePublicPage({ active, signedIn, fallbackName, reviewMode, profile, privacy, identity, concepts, positions, works, sources, practices, beliefHistory, onSavePrivacy }: ProfilePublicPageProps) {
  const { toast } = useToast();
  const [privacyDraft, setPrivacyDraft] = useState<ProfilePrivacySettings>(privacy);
  const [privacyDraftBase, setPrivacyDraftBase] = useState(privacy);
  const [saving, setSaving] = useState(false);
  const [pendingPublication, setPendingPublication] = useState<{ privacy: ProfilePrivacySettings; snapshot: PublicProfileSnapshot; expectedVersion: { dateUpdated?: string } } | null>(null);
  const publishButtonRef = useRef<HTMLButtonElement>(null);
  const shareSlugInput = useRef<HTMLInputElement>(null);
  const shareSlugFeedback = useId();
  const [showSlugError, setShowSlugError] = useState(false);
  const choose = (patch: Partial<ProfilePrivacySettings>) => setPrivacyDraft((previous) => ({ ...previous, ...patch }));

  useEffect(() => {
    if (JSON.stringify(privacyDraft) !== JSON.stringify(privacyDraftBase) || JSON.stringify(privacy) === JSON.stringify(privacyDraftBase)) return;
    if (privacyDraftBase.dateUpdated && (!privacy.dateUpdated || privacy.dateUpdated < privacyDraftBase.dateUpdated)) return;
    setPrivacyDraft(privacy);
    setPrivacyDraftBase(privacy);
  }, [privacy, privacyDraft, privacyDraftBase]);
  const sharingChoicesChanged = privacyDraftBase.dateUpdated !== privacy.dateUpdated
    && (!privacyDraftBase.dateUpdated || Boolean(privacy.dateUpdated && privacy.dateUpdated > privacyDraftBase.dateUpdated));

  const publicSnapshot = buildPublicProfileSnapshot(privacyDraft, profile, {
    ...identity, fallbackName: fallbackName,
  }, {
    concepts, positions, works, sources, practices, beliefHistory,
  });
  const validShareSlug = isValidPublicProfileSlug(publicSnapshot.shareSlug);
  /* The doors under a visitor's name are the Atlas views and Artifacts that
     have been shared, and those are kept with the shares rather than on the
     profile. Until this page reads them, the preview shows the page with none,
     which is what a profile with nothing shared actually looks like. */
  const previewDestinations: ProfileDestination[] = [];
  const { canPublish, requiresConfirmation } = publicProfileSaveMode(signedIn, reviewMode, publicSnapshot.enabled, privacyDraft.requireConfirmationBeforePublic);
  const invalidShareSlug = showSlugError && publicSnapshot.enabled && !validShareSlug;

  const savePrivacy = async ({ privacy: choices, snapshot, expectedVersion }: NonNullable<typeof pendingPublication>) => {
    setSaving(true);
    try {
      const nextPrivacy = { ...choices, shareSlug: snapshot.shareSlug };
      const saved = await onSavePrivacy(nextPrivacy, snapshot, expectedVersion);
      setPrivacyDraftBase(saved);
      setPrivacyDraft((current) => current === choices ? saved : current);
      toast({ title: canPublish ? 'Sharing choices saved' : 'Preview choices saved', description: canPublish ? undefined : 'No public page was created.' });
    } finally { setSaving(false); }
  };

  const requestPrivacySave = () => {
    if (sharingChoicesChanged) return;
    if (publicSnapshot.enabled && !validShareSlug) {
      setShowSlugError(true);
      shareSlugInput.current?.focus();
      return;
    }
    const publication = { privacy: privacyDraft, snapshot: publicSnapshot, expectedVersion: { dateUpdated: privacyDraftBase.dateUpdated } };
    if (requiresConfirmation) {
      setPendingPublication(publication);
      return;
    }
    void savePrivacy(publication).catch((error) => toast({ variant: 'destructive', title: 'Public profile not saved', description: error instanceof Error ? error.message : 'Noesis could not save your sharing choices.' }));
  };

  if (!active) return null;
  return (
    <div className="noesis-share">
      <div className="noesis-share__choices">
        <section aria-labelledby="share-address">
          <h2 id="share-address">Address</h2>
          <Field label="Profile URL name"><Input ref={shareSlugInput} value={privacyDraft.shareSlug || ''} onChange={(event) => choose({ shareSlug: event.target.value })} placeholder="your-public-noesis" aria-invalid={invalidShareSlug || undefined} aria-describedby={shareSlugFeedback} /></Field>
          <p id={shareSlugFeedback} role={invalidShareSlug ? 'alert' : undefined} className={`break-all text-sm ${invalidShareSlug ? 'text-destructive' : 'text-muted-foreground'}`}>
            {invalidShareSlug || !validShareSlug ? 'Use 3 to 60 letters, numbers, or hyphens.' : `${canPublish ? 'Public link' : 'Example link'}: /p/${publicSnapshot.shareSlug}`}
          </p>
          <SwitchRow label={canPublish ? 'Publish profile' : 'Preview a public profile'} checked={privacyDraft.publicProfileEnabled} onCheckedChange={(checked) => choose({ publicProfileEnabled: checked })} />
          {canPublish && privacy.publicProfileEnabled && privacy.shareSlug && <a href={`/p/${privacy.shareSlug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent hover:underline">Open published profile <ExternalLink className="size-3.5" aria-hidden="true" /></a>}
        </section>
        <section aria-labelledby="share-you">
          <h2 id="share-you">About you</h2>
          <div>
            <SwitchRow label="Introduction" checked={privacyDraft.publicBioEnabled ?? true} onCheckedChange={(checked) => choose({ publicBioEnabled: checked })} />
            <SwitchRow label="Philosophy name and statement" checked={privacyDraft.publicPhilosophyEnabled ?? true} onCheckedChange={(checked) => choose({ publicPhilosophyEnabled: checked })} />
            <SwitchRow label="Current season" checked={privacyDraft.publicSeasonEnabled ?? true} onCheckedChange={(checked) => choose({ publicSeasonEnabled: checked })} />
            <SwitchRow label="Recurring themes" checked={privacyDraft.publicThemesEnabled ?? true} onCheckedChange={(checked) => choose({ publicThemesEnabled: checked })} />
            <SwitchRow label="Profile photo" checked={privacyDraft.publicAvatarEnabled === true} onCheckedChange={(checked) => choose({ publicAvatarEnabled: checked })} />
          </div>
        </section>
        <section aria-labelledby="share-work">
          <h2 id="share-work">Your work</h2>
          <div>
            <PublicationPicker title="Concepts" enabled={privacyDraft.publicConceptsEnabled} items={concepts.map((item) => ({ id: item.id, label: item.name }))} selectedIds={privacyDraft.publicConceptIds} onEnabledChange={(checked) => choose({ publicConceptsEnabled: checked })} onSelectionChange={(ids) => choose({ publicConceptIds: ids })} />
            <PublicationPicker title="Positions" enabled={privacyDraft.publicPositionsEnabled} items={positions.map((item) => ({ id: item.id, label: item.statement || item.title }))} selectedIds={privacyDraft.publicPositionIds} onEnabledChange={(checked) => choose({ publicPositionsEnabled: checked })} onSelectionChange={(ids) => choose({ publicPositionIds: ids })} />
            <PublicationPicker title="Works" enabled={privacyDraft.publicWorksEnabled} items={works.map((item) => ({ id: item.id, label: item.title }))} selectedIds={privacyDraft.publicWorkIds} onEnabledChange={(checked) => choose({ publicWorksEnabled: checked })} onSelectionChange={(ids) => choose({ publicWorkIds: ids })} />
            <PublicationPicker title="Practices" enabled={privacyDraft.publicPracticesEnabled} items={practices.map((item) => ({ id: item.id, label: item.title }))} selectedIds={privacyDraft.publicPracticeIds} onEnabledChange={(checked) => choose({ publicPracticesEnabled: checked })} onSelectionChange={(ids) => choose({ publicPracticeIds: ids })} />
            <PublicationPicker title="Sources" enabled={privacyDraft.publicSourcesEnabled} items={sources.map((item) => ({ id: item.id, label: item.title }))} selectedIds={privacyDraft.publicSourceIds} onEnabledChange={(checked) => choose({ publicSourcesEnabled: checked })} onSelectionChange={(ids) => choose({ publicSourceIds: ids })} />
            <PublicationPicker title="Belief history" enabled={privacyDraft.publicBeliefBiographyEnabled} items={beliefHistory.map((item) => ({ id: item.id, label: item.summary }))} selectedIds={privacyDraft.publicBeliefHistoryIds} onEnabledChange={(checked) => choose({ publicBeliefBiographyEnabled: checked })} onSelectionChange={(ids) => choose({ publicBeliefHistoryIds: ids })} />
          </div>
          <p className="text-sm text-muted-foreground">Private notes, annotations, unknowns, and pattern feedback are never published.</p>
        </section>
        <section aria-labelledby="share-look">
          <h2 id="share-look">How it looks</h2>
          <PublicLook accent={privacyDraft.publicThemeAccent} heading={privacyDraft.publicThemeHeading} onAccentChange={(value) => choose({ publicThemeAccent: value })} onHeadingChange={(value) => choose({ publicThemeHeading: value })} />
        </section>
        {sharingChoicesChanged && <div className="space-y-2 border-y border-border py-3">
          <p role="status" className="text-sm text-muted-foreground">Sharing choices changed in another tab. Reload them before publishing.</p>
          <Button type="button" variant="outline" onClick={() => { setPrivacyDraftBase(privacy); setPrivacyDraft(privacy); }}>Discard draft and reload choices</Button>
        </div>}
      </div>

      <section className="noesis-share__preview" aria-labelledby="share-preview">
        <div className="noesis-share__bar">
          <h2 id="share-preview">What a visitor sees</h2>
          <Badge variant="outline">{!canPublish ? 'Demo only' : publicSnapshot.enabled ? 'Will be public after saving' : 'Private'}</Badge>
          <Button ref={publishButtonRef} onClick={requestPrivacySave} disabled={saving || sharingChoicesChanged}><Save className="mr-2 size-4" aria-hidden="true" />{saving ? 'Saving choices' : canPublish ? 'Save public profile' : 'Save preview choices'}</Button>
        </div>
        <p className="text-sm text-muted-foreground">{canPublish ? 'This uses your saved name and philosophy. ' : 'Preview choices stay in this workspace. No public page is created. '}{publicSnapshot.enabled && !previewDestinations.length && 'Share an Atlas or an Artifact and its pin appears under your name.'}</p>
        {publicSnapshot.enabled ? <>
          <div className="noesis-share__page">
            <p aria-hidden="true"><i /><i /><i /><span>/p/{publicSnapshot.shareSlug || 'your-public-noesis'}</span></p>
            <div aria-hidden="true" className="pointer-events-none select-none" style={{ zoom: 0.72 }}><PublicProfileView inset profile={publicSnapshot} destinations={previewDestinations} /></div>
          </div>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Everything in it</summary>
            <ProfileSnapshotContent snapshot={publicSnapshot} />
          </details>
        </> : <div className="noesis-share__off"><p>{canPublish ? 'Your page is off. After saving, nobody can open it.' : 'The preview is off.'}</p><Button type="button" variant="outline" onClick={() => choose({ publicProfileEnabled: true })}>{canPublish ? 'Turn it on' : 'Show the preview'}</Button></div>}
        {reviewMode && <a href="/preview/public-profile/" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent hover:underline">Open sample public profile <ExternalLink className="size-3.5" aria-hidden="true" /></a>}
      </section>

      <ConfirmActionDialog open={Boolean(pendingPublication)} onOpenChange={(open) => { if (!open) setPendingPublication(null); }}
        returnFocusRef={publishButtonRef}
        title={canPublish ? 'Publish these profile details?' : 'Save this profile preview?'}
        description={canPublish ? 'Anyone with the public link can read and copy the information shown in your preview.' : 'These choices stay in this workspace and do not create a public page.'}
        confirmLabel={canPublish ? 'Publish profile' : 'Save preview choices'} onConfirm={() => pendingPublication ? savePrivacy(pendingPublication) : undefined}>
        {pendingPublication && (
          <div role="region" aria-label="Details to be published" tabIndex={0} className="max-h-[34dvh] min-h-0 min-w-0 overflow-y-auto overscroll-contain border-y border-border px-1 pb-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
            <p className="mt-3 break-all text-xs text-muted-foreground">{canPublish ? 'Public link' : 'Example link'}: /p/{pendingPublication.snapshot.shareSlug}</p>
            <ProfileSnapshotContent snapshot={pendingPublication.snapshot} />
          </div>
        )}
      </ConfirmActionDialog>
    </div>
  );
}

function ProfileSnapshotContent({ snapshot }: { snapshot: PublicProfileSnapshot }) {
  return (
    <>
      <div className="mt-4 flex items-center gap-3">
        {snapshot.avatarUrl && <img src={snapshot.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-10 shrink-0 rounded-full object-cover" />}
        <p className="min-w-0 break-words font-headline text-2xl font-semibold">{snapshot.displayName}</p>
      </div>
      {snapshot.bio && <p className="mt-2 break-words text-sm leading-6 text-muted-foreground">{snapshot.bio}</p>}
      {snapshot.philosophyName && <PreviewLine label={snapshot.philosophyNameStatus === 'established' ? 'Established philosophy' : 'Working philosophy name'} value={snapshot.philosophyName} />}
      {snapshot.philosophyStatement && <p className="mt-3 break-words text-sm leading-6">{snapshot.philosophyStatement}</p>}
      {snapshot.currentSeason && <PreviewLine label="Current season" value={snapshot.currentSeason} />}
      {snapshot.themes.length > 0 && <PreviewLine label="Recurring themes" value={snapshot.themes.join(', ')} />}
      {publicProfileSections(snapshot, formatShortDate).map(({ label, items }) => (
        <details key={label} className="mt-3 border-t border-border pt-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">{label} ({items.length})</summary>
          <ul className="space-y-2 pb-2 text-sm">{items.map((item) => <li key={item.id} className="break-words">{item.label}{item.detail && <span className="block text-xs text-muted-foreground">{item.detail}</span>}</li>)}</ul>
        </details>
      ))}
    </>
  );
}

function PublicationPicker({ title, enabled, items, selectedIds, onEnabledChange, onSelectionChange }: { title: string; enabled: boolean; items: Array<{ id: string; label: string }>; selectedIds?: string[]; onEnabledChange: (checked: boolean) => void; onSelectionChange: (ids: string[]) => void }) {
  const [search, setSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const choices = useRef(new Map<string, HTMLInputElement>());
  const pendingFocus = useRef<string | null>(null);
  const selected = publicProfileSelectedIds(items, selectedIds);
  const results = publicProfilePickerResults(items, selected, search);
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    (choices.current.get(pendingFocus.current) ?? searchInput.current)?.focus();
    pendingFocus.current = null;
  });
  const atLimit = selected.length >= PUBLIC_PROFILE_SECTION_LIMIT;
  const toggle = (id: string) => {
    if (selected.includes(id)) onSelectionChange(selected.filter((item) => item !== id));
    else if (!atLimit) onSelectionChange([...selected, id]);
  };
  const renderItem = (item: { id: string; label: string }, checked: boolean) => (
    <label key={item.id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--button-radius)] px-2 py-2 text-sm hover:bg-muted/20">
      <input type="checkbox" checked={checked} disabled={atLimit && !checked}
        ref={(node) => { if (node) choices.current.set(item.id, node); else choices.current.delete(item.id); }}
        onChange={(event) => {
          if (document.activeElement === event.currentTarget) pendingFocus.current = item.id;
          toggle(item.id);
        }}
        className="mt-1 size-4 shrink-0 accent-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" />
      <span className="min-w-0 break-words leading-5">{item.label}</span>
    </label>
  );
  return (
    <div className="noesis-share__pick">
      <div className="flex min-h-14 items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground" aria-live="polite">{enabled ? `${selected.length} of ${PUBLIC_PROFILE_SECTION_LIMIT} selected` : 'Not shared'}</div>
        </div>
        <Switch aria-label={`Share ${title}`} checked={enabled} onCheckedChange={onEnabledChange} />
      </div>
      {enabled && <details className="group border-t border-border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-xs font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Choose {title.toLocaleLowerCase()}<ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-2 border-t border-border p-2">
          {items.length > 0 && <Input ref={searchInput} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Find ${title.toLocaleLowerCase()}`} aria-label={`Search ${title.toLocaleLowerCase()} to share`} className="min-h-11" />}
          <div className="max-h-56 space-y-2 overflow-y-auto overscroll-contain">
            {results.selected.length > 0 && <div role="group" aria-label="Selected items">
              <p className="px-2 pt-1 text-xs font-medium text-muted-foreground">Selected</p>
              {results.selected.map((item) => renderItem(item, true))}
            </div>}
            {results.available.length > 0 && <div role="group" aria-label="Available items">
              {results.selected.length > 0 && <p className="border-t border-border px-2 pt-2 text-xs font-medium text-muted-foreground">Available</p>}
              {results.available.map((item) => renderItem(item, false))}
            </div>}
            {!items.length && <p className="p-2 text-sm text-muted-foreground">Nothing available to share.</p>}
            {items.length > 0 && search.trim() && !results.available.length && <p role="status" className="p-2 text-sm text-muted-foreground">No other items match this search.</p>}
          </div>
        </div>
      </details>}
    </div>
  );
}

/**
 * A public profile that looks like every other one says nothing about whose
 * it is. The owner picks an accent and a heading face from the same sets the
 * workspace uses, so the page carries their room's colour and type without
 * anyone having to invent a palette.
 */
function PublicLook({ accent, heading, onAccentChange, onHeadingChange }: {
  accent?: string;
  heading?: string;
  onAccentChange: (value: string) => void;
  onHeadingChange: (value: string) => void;
}) {
  const chosenAccent = publicProfileAccent(accent);
  const chosenHeading = publicProfileHeading(heading);
  return (
    <div>
      <p className="text-sm text-muted-foreground">Visitors see this colour and this heading face, not their own.</p>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Profile colour">
        {PUBLIC_PROFILE_ACCENTS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={chosenAccent === id}
            aria-label={label}
            onClick={() => onAccentChange(id)}
            data-noesis-theme={id}
            className={`size-11 !rounded-full bg-accent transition-transform ${chosenAccent === id ? 'ring-2 ring-foreground ring-offset-2 ring-offset-card' : 'hover:scale-105'}`}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Heading face">
        {PUBLIC_PROFILE_HEADINGS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={chosenHeading === id}
            onClick={() => onHeadingChange(id)}
            data-noesis-heading={id}
            className={`min-h-11 rounded-full border px-3 font-headline text-sm ${chosenHeading === id ? 'border-accent bg-accent-muted' : 'border-border'}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SwitchRow({ label, checked, onCheckedChange }: { label: string; checked: boolean; onCheckedChange: (checked: boolean) => void }) { return <label className="noesis-share__switch"><span>{label}</span><Switch aria-label={label} checked={checked} onCheckedChange={onCheckedChange} /></label>; }
function PreviewLine({ label, value }: { label: string; value: string }) { return <p className="mt-3 text-sm"><span className="block text-muted-foreground">{label}</span><span className="font-medium">{value}</span></p>; }
