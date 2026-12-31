'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, ImagePlus, LogOut, X } from 'lucide-react';
import { signOutOfDevice } from '@/firebase/sign-out';
import { useAuth, useFirestore } from '@/firebase';
import { AiAssistedHistory } from '@/components/ai/AiAssistedHistory';
import { AiProvenanceBadge } from '@/components/ai/AiProvenanceBadge';
import { ContextualAiPanel } from '@/components/ai/ContextualAiPanel';
import { NoesisAiMark } from '@/components/ai/NoesisAiMark';
import { ProfileMirror } from '@/components/Profile/ProfileMirror';
import { ProfilePublicPage } from '@/components/Profile/ProfilePublicPage';
import { ShapeMyPhilosophy } from '@/components/Profile/ShapeMyPhilosophy';
import { PageHeader } from '@/components/shared/PageHeader';
import { UnsavedBar } from '@/components/shared/UnsavedBar';
import { WorkspaceTabs } from '@/components/shared/WorkspaceTabs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { aiDepthFor } from '@/lib/ai-depth';
import { profileStatementFromSynthesis, resolvedAiHistory, type AiReviewResult, type ContextualAiAction } from '@/lib/contextual-ai';
import { thinkingHistoryDate } from '@/lib/evolution-history';
import { isInquiryActive } from '@/lib/inquiry-state';
import { isLivePosition } from '@/lib/position-state';
import { profileEditPatch, profileReviewTarget } from '@/lib/profile-edit';
import { PROFILE_PHOTO_TYPES, profilePhotoThumbnail } from '@/lib/profile-photo';
import { formatShortDate, writtenPortrait, type PortraitKind } from '@/lib/profile-portrait';
import { REVIEW_WORKSPACE_UID } from '@/lib/review-workspace-config';
import type { UserProfile, VaultEntry } from '@/lib/types';
import { countPersistedRecords, persistedConceptRecords } from '@/lib/workspace-counts';
import type { ProfileRoutePageProps } from '@/components/pages/ProfileRoutePage';

type ProfilePageProps = Omit<ProfileRoutePageProps, 'onNavigate'> & { onNavigate: (view: string, targetId?: string) => void };
type ProfileView = 'portrait' | 'mirror' | 'public';
const VIEW_OF: Record<PortraitKind, string> = { concept: 'concepts', position: 'vault', inquiry: 'questions', source: 'library', practice: 'labs', work: 'studio' };

/** A record named in a sentence. A span, because a button cannot break across lines with the words around it. */
function RecordName({ onOpen, children }: { onOpen: () => void; children: string }) {
  return <span role="link" tabIndex={0} onClick={onOpen} onKeyDown={(event) => { if (event.key === 'Enter') onOpen(); }}>{children}</span>;
}

/**
 * Your profile, as the title page of a book about you. Your name, photo,
 * introduction and philosophy are written straight onto the page. Under them
 * is a portrait in sentences, made only from your records, where every name
 * opens the record it stands for.
 */
export function ProfilePage({ user, reviewMode, profile, aiSettings, privacy, concepts: workspaceConcepts, inquiries, positions, sources, works, practices, thinkingEvents, beliefProfiles, unknowns, thinkingPatterns, onSaveProfile, onSavePrivacy, onUpdateUnknown, onUpdateThinkingPattern, onNavigate }: ProfilePageProps) {
  const concepts = useMemo(() => persistedConceptRecords(workspaceConcepts), [workspaceConcepts]);
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [view, setView] = useState<ProfileView>('portrait');
  const [profileDraft, setProfileDraft] = useState<UserProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [shaping, setShaping] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoInput = useRef<HTMLInputElement>(null);
  const profileBaselineRef = useRef(profile);
  const write = (patch: Partial<UserProfile>) => setProfileDraft((previous) => ({ ...previous, ...patch }));
  const avatarUrl = profileDraft.avatarUrl || profileDraft.photoURL;
  const savedReviews = resolvedAiHistory(profileDraft.aiReviewHistory, {
    id: 'legacy-philosophy-review', action: 'synthesize_profile_philosophy', title: 'Philosophy review',
    content: profileDraft.philosophySynthesisReview || '', date: profileDraft.philosophySynthesisReviewedAt || profileDraft.dateUpdated || '',
  });

  useEffect(() => {
    const previous = profileBaselineRef.current;
    if (JSON.stringify(profile) === JSON.stringify(previous)) return;
    profileBaselineRef.current = profile;
    setProfileDraft((current) => ({ ...profile, ...profileEditPatch(previous, current) }));
  }, [profile]);

  const rankedConcepts = useMemo(() => [...concepts].sort((a, b) => (b.links.length + b.sourceIds.length) - (a.links.length + a.sourceIds.length)), [concepts]);
  const activePositions = useMemo(() => positions.filter(isLivePosition).sort((a, b) => b.confidence - a.confidence), [positions]);
  const shareablePositions = useMemo(() => positions.filter((item) => item.status !== 'rejected' && item.status !== 'abandoned').sort((a, b) => b.confidence - a.confidence), [positions]);
  const openInquiries = useMemo(() => inquiries.filter(isInquiryActive), [inquiries]);
  const openUnknowns = useMemo(() => unknowns.filter((item) => item.status !== 'resolved' && item.status !== 'archived'), [unknowns]);
  const sourceLeaders = useMemo(() => [...sources].sort((a, b) => b.annotations.length - a.annotations.length).slice(0, 5), [sources]);
  const publicBeliefEvents = useMemo(() => thinkingEvents
    .filter((event) => event.entityType === 'position' && Number.isFinite(thinkingHistoryDate(event.createdAt)))
    .sort((a, b) => thinkingHistoryDate(b.createdAt) - thinkingHistoryDate(a.createdAt)), [thinkingEvents]);
  const recentBeliefEvents = publicBeliefEvents.slice(0, 8);
  const challengedPositions = useMemo(() => beliefProfiles.filter((item) => (item.challengedBy || []).length > 0).sort((a, b) => (b.challengedBy?.length || 0) - (a.challengedBy?.length || 0)).slice(0, 5).map((item) => positions.find((position) => position.id === item.positionId)).filter(Boolean) as VaultEntry[], [beliefProfiles, positions]);

  const derivedIdentity = useMemo(() => {
    const themes = rankedConcepts.slice(0, 5).map((concept) => concept.name);
    const activePracticeCount = practices.filter((item) => item.status === 'active').length;
    const revisionCount = thinkingEvents.filter((event) => ['position_revised', 'confidence_changed', 'stress_test_answered'].includes(event.eventType)).length;
    const season = activePracticeCount > 0 ? 'Testing ideas in practice' : revisionCount > 1 ? 'Revising established positions' : openInquiries.length > activePositions.length ? 'Exploring open questions' : works.length > 0 ? 'Turning thought into expression' : concepts.length > 0 ? 'Building a philosophical vocabulary' : 'Beginning a philosophy workspace';
    return { themes, season, leadingPosition: activePositions[0], evidenceLine: `${concepts.length} concepts, ${countPersistedRecords(positions)} positions (${countPersistedRecords(activePositions)} active), ${openInquiries.length} open inquiries, and ${activePracticeCount} active practices` };
  }, [activePositions, concepts.length, openInquiries.length, positions, practices, rankedConcepts, thinkingEvents, works.length]);

  const openEdges = useMemo(() => ({
    tensions: positions.filter((position) => (position.evidenceAgainst || []).length > 0 || position.status === 'questioning').slice(0, 5).map((position) => position.statement || position.title),
    unsupported: activePositions.filter((position) => (position.evidenceFor || []).length === 0 && position.sourceIds.length === 0).slice(0, 5).map((position) => position.statement || position.title),
  }), [activePositions, positions]);

  const philosophyEvidenceCount = rankedConcepts.length
    + activePositions.length
    + inquiries.filter((item) => item.answer?.trim() || item.currentIntuition?.trim()).length
    + practices.filter((item) => item.observedOutcome?.trim() || item.logs?.length).length
    + works.filter((item) => (item.body || item.draftContent || '').trim()).length;

  const setPhoto = (url: string) => {
    setPhotoError('');
    setProfileDraft((previous) => ({ ...previous, avatarUrl: url, photoURL: url }));
  };

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPreparingPhoto(true);
    setPhotoError('');
    try {
      setPhoto(await profilePhotoThumbnail(file));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Could not prepare this photo.');
    } finally {
      setPreparingPhoto(false);
    }
  };

  const saveProfile = async () => {
    const patch = profileEditPatch(profileBaselineRef.current, profileDraft);
    if (!Object.keys(patch).length) return;
    setSaving(true);
    try { await onSaveProfile(patch); toast({ title: 'Profile saved', description: 'Your identity and philosophy name are up to date.' }); }
    catch { toast({ variant: 'destructive', title: 'Profile not saved', description: 'Noesis could not save your profile right now.' }); }
    finally { setSaving(false); }
  };

  const handleSignOut = async () => {
    try { await signOutOfDevice(auth, firestore); }
    catch { toast({ variant: 'destructive', title: 'Sign out failed', description: 'Noesis could not sign you out right now.' }); }
  };

  const buildPhilosophyEnvelope = useCallback((action: ContextualAiAction, userPrompt?: string) => {
    if (action !== 'synthesize_profile_philosophy') return null;
    const itemMemory = [
      `Philosophy name: ${profileDraft.philosophyName?.trim() || 'Not named yet'}`,
      `Naming status: ${profileDraft.philosophyNameStatus || 'working'}`,
      `Current statement: ${profileDraft.philosophyStatement?.trim() || 'Not written yet'}`,
      `Current season: ${derivedIdentity.season}`,
      `Record coverage: ${concepts.length} concepts, ${activePositions.length} active positions, ${inquiries.length} inquiries, ${practices.length} practices, ${works.length} works, ${sources.length} sources`,
      `Open edges: ${openUnknowns.length} unknowns; ${openEdges.tensions.length} challenged positions; ${openEdges.unsupported.length} positions without recorded support`,
    ];
    const linkedMemory = [
      ...rankedConcepts.slice(0, 4).map((concept) => `Concept: ${concept.name}; definition: ${concept.description || 'not recorded'}; links ${concept.links.length}; sources ${concept.sourceIds.length}`),
      ...activePositions.slice(0, 5).map((position) => `Position: ${(position.statement || position.title).slice(0, 420)}; confidence ${Math.round(position.confidence)}%; support ${position.evidenceFor?.length || 0}; challenges ${position.evidenceAgainst?.length || 0}; assumptions ${position.assumptions?.length || 0}; status ${position.status}`),
      ...inquiries.filter((inquiry) => inquiry.answer?.trim() || inquiry.currentIntuition?.trim() || inquiry.uncertainty?.trim()).slice(0, 3).map((inquiry) => `Inquiry: ${inquiry.text.slice(0, 300)}; status ${inquiry.status}; current view ${inquiry.answer || inquiry.currentIntuition || 'none'}; uncertainty ${inquiry.uncertainty || 'not recorded'}`),
      ...practices.filter((practice) => practice.observedOutcome?.trim() || practice.logs?.length).slice(0, 3).map((practice) => `Practice: ${practice.title}; hypothesis ${practice.hypothesis || 'not recorded'}; observed ${practice.observedOutcome || 'not summarized'}; interpretation ${practice.interpretation || 'not recorded'}; effect ${practice.effectOnPosition || 'not recorded'}`),
      ...works.filter((work) => (work.body || work.draftContent || '').trim()).slice(0, 2).map((work) => `Work: ${work.title} (${work.type}, ${work.status}); excerpt ${(work.body || work.draftContent || '').slice(0, 360)}`),
      ...sourceLeaders.slice(0, 2).map((source) => `Source reflection: ${source.title}${source.creator ? ` by ${source.creator}` : ''}; lasting idea ${source.capture?.after?.lasting || source.capture?.after?.beliefChange || source.capture?.after?.coreArgument || 'not recorded'}`),
      ...recentBeliefEvents.slice(0, 1).map((event) => `Recent position change: ${event.summary}; reason ${event.userReason || event.systemReason || 'not recorded'}`),
    ].slice(0, 20);
    return {
      action,
      targetType: 'profile' as const,
      targetId: profile.id || user?.uid || 'current-profile',
      scope: 'linked_items' as const,
      itemMemory,
      linkedMemory,
      userPrompt,
    };
  }, [activePositions, concepts.length, derivedIdentity.season, inquiries, openEdges.tensions.length, openEdges.unsupported.length, openUnknowns.length, practices, profile.id, profileDraft.philosophyName, profileDraft.philosophyNameStatus, profileDraft.philosophyStatement, rankedConcepts, recentBeliefEvents, sourceLeaders, sources.length, user?.uid, works]);

  const acceptPhilosophySynthesis = async (result: AiReviewResult, editedContent: string) => {
    await onSaveProfile({}, { result, text: editedContent, baseline: profile });
    const statement = profileStatementFromSynthesis(editedContent);
    if (statement) setProfileDraft((current) => ({ ...current, philosophyStatement: statement }));
  };

  /* The save was in the header alone, so editing the philosophy near the foot
     of the page meant scrolling to the top to keep it. */
  const profileDirty = Object.keys(profileEditPatch(profileBaselineRef.current, profileDraft)).length > 0;

  const portrait = writtenPortrait({
    concepts: rankedConcepts.map(({ id, name }) => ({ id, label: name })),
    position: activePositions[0] && { id: activePositions[0].id, label: activePositions[0].statement || activePositions[0].title, confidence: activePositions[0].confidence },
    inquiries: openInquiries.map(({ id, text }) => ({ id, label: text })),
    sources: sourceLeaders.filter((source) => source.annotations.length).map(({ id, title }) => ({ id, label: title })),
    practices: practices.filter((practice) => practice.status === 'active').map(({ id, title }) => ({ id, label: title })),
    works: works.map(({ id, title }) => ({ id, label: title })),
  });
  const name = profileDraft.displayName || user?.displayName || '';
  const status = profileDraft.philosophyNameStatus || 'working';
  const photoBusy = preparingPhoto || saving;

  return (
    <div className="noesis-page noesis-profile-page" data-noesis-identity="intellectual-portrait">
      {view === 'portrait' && <UnsavedBar dirty={profileDirty} saving={saving} onSave={saveProfile} onDiscard={() => setProfileDraft(profileBaselineRef.current)} />}
      <div className="noesis-page-inner flex flex-col gap-5">
        <PageHeader title="Profile" description="Who you are, what your records say, and what you choose to share." />
        <WorkspaceTabs value={view} onChange={setView} label="Profile views" items={[{ id: 'portrait', label: 'Portrait' }, { id: 'mirror', label: 'Mirror' }, { id: 'public', label: 'Public page' }]} />

        {view === 'portrait' && <div className="noesis-portrait">
          <header className="noesis-portrait__title">
            <div className="noesis-portrait__photo">
              <div className="noesis-portrait__frame">{avatarUrl ? <img src={avatarUrl} alt={name ? `${name}` : 'Your photo'} referrerPolicy="no-referrer" /> : <span aria-hidden="true">{name.trim().charAt(0) || '?'}</span>}</div>
              <input ref={photoInput} type="file" hidden accept={PROFILE_PHOTO_TYPES.join(',')} aria-label="Profile photo" onChange={choosePhoto} disabled={photoBusy} />
              <div>
                <Button type="button" variant="ghost" size="sm" onClick={() => photoInput.current?.click()} disabled={photoBusy}><ImagePlus aria-hidden="true" />{preparingPhoto ? 'Preparing…' : avatarUrl ? 'Change' : 'Add a photo'}</Button>
                {avatarUrl && <Button type="button" variant="ghost" size="sm" onClick={() => setPhoto('')} disabled={photoBusy}><X aria-hidden="true" />Remove</Button>}
              </div>
              {photoError ? <p role="alert" className="text-destructive">{photoError}</p>
                : <p role="status">{avatarUrl !== (profile.avatarUrl || profile.photoURL) ? 'Save to keep your photo change.' : !avatarUrl && 'JPEG, PNG or WebP, up to 10 MB.'}</p>}
            </div>
            <div className="noesis-portrait__who">
              <textarea rows={1} className="noesis-portrait__name" aria-label="Display name" value={profileDraft.displayName || ''} placeholder={user?.displayName || 'Your name'} onChange={(event) => write({ displayName: event.target.value.replace(/\n/g, '') })} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
              <p className="noesis-portrait__season">{derivedIdentity.season}</p>
              <textarea rows={2} className="noesis-portrait__bio" aria-label="Introduction" value={profileDraft.bio || ''} placeholder="Introduce yourself, and the questions that matter to you." onChange={(event) => write({ bio: event.target.value })} />
            </div>
          </header>

          <section className="noesis-portrait__creed" aria-label="Your philosophy">
            <div className="noesis-portrait__creed-name">
              <textarea rows={1} aria-label="Philosophy name" value={profileDraft.philosophyName || ''} placeholder="An unnamed philosophy" onChange={(event) => write({ philosophyName: event.target.value.replace(/\n/g, '') })} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
              {profileDraft.philosophyName?.trim() && <div role="radiogroup" aria-label="Naming status">
                {([['working', 'Working name'], ['established', 'Established']] as const).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={status === id} onClick={() => write({ philosophyNameStatus: id })}>{label}</button>)}
              </div>}
            </div>
            <textarea rows={3} className="noesis-portrait__statement" aria-label="Philosophy statement" value={profileDraft.philosophyStatement || ''} placeholder="The one idea that ties your thinking together, in your own words." onChange={(event) => write({ philosophyStatement: event.target.value })} />
            {profile.philosophyStatementProvenance && <AiProvenanceBadge provenance={profile.philosophyStatementProvenance} target={profileReviewTarget(profile.philosophyStatementProvenance.provenanceId, 'philosophyStatement')} title="Working philosophy statement" />}
            <div className="noesis-portrait__help">
              <button type="button" onClick={() => setShaping(true)}><b>Shape My Philosophy</b><span>Questions that walk you from your records to a statement. You write every word.</span><ArrowRight className="size-5" aria-hidden="true" /></button>
              <div>
                <b><NoesisAiMark className="size-6" />A second reading</b>
                <span>{philosophyEvidenceCount < 3 ? 'Develop at least three concepts, positions, inquiry answers, practices or works first.' : 'Noesis compares your strongest records and proposes wording for you to edit. Nothing is saved or published for you.'}</span>
                {aiSettings.aiAssistanceEnabled ? <ContextualAiPanel
                  itemHistory={savedReviews}
                  actions={['synthesize_profile_philosophy']}
                  buildEnvelope={buildPhilosophyEnvelope}
                  enabled={philosophyEvidenceCount >= 3}
                  showContextBeforeSending={aiSettings.showContextBeforeSending}
                  reasoningDepth={aiDepthFor(aiSettings, 'profile')}
                  onAccept={acceptPhilosophySynthesis}
                  buttonLabel="Request synthesis"
                  promptPlaceholder="For example: Is my confidence consistent with my evidence and tested practices?"
                /> : <Button variant="outline" size="sm" onClick={() => onNavigate('settings')}>Enable in Settings</Button>}
              </div>
            </div>
            {savedReviews.length > 0 && (
              <div>
                <AiAssistedHistory
                  title="Saved philosophy reviews"
                  entries={savedReviews.map((entry) => ({
                    ...entry,
                    originDetails: entry.id.startsWith('ai-review-') ? {
                      provenance: { provenanceId: entry.id, kind: 'ai-assisted' },
                      target: profileReviewTarget(entry.id, 'aiReviewHistory.content'),
                    } : undefined,
                  }))}
                  onChange={async (aiReviewHistory) => {
                    const patch = { aiReviewHistory, dateUpdated: new Date().toISOString() };
                    await onSaveProfile(patch);
                    setProfileDraft((current) => ({ ...current, ...patch }));
                  }}
                />
              </div>
            )}
          </section>

          <section className="noesis-portrait__written" aria-labelledby="portrait-written">
            <h2 id="portrait-written">As your records tell it</h2>
            {portrait.length ? <p>{portrait.map(({ kind, parts }) => <span key={kind} data-tone={kind}>{parts.map((part, index) => typeof part === 'string' ? part : <RecordName key={index} onOpen={() => onNavigate(VIEW_OF[part.kind], part.id)}>{part.label}</RecordName>)} </span>)}</p>
              : <p>Nothing yet. Add a source, define a concept or take a position, and this portrait begins to write itself.</p>}
            <small>From {derivedIdentity.evidenceLine}. It describes your records today, not a fixed you.</small>
          </section>

          <div className="noesis-portrait__turns">
            <section aria-labelledby="portrait-turns">
              <h2 id="portrait-turns">How your mind has changed</h2>
              {recentBeliefEvents.length ? <ol>{recentBeliefEvents.slice(0, 5).map((event) => <li key={event.id}><time dateTime={event.createdAt}>{formatShortDate(event.createdAt)}</time><button type="button" onClick={() => event.entityId ? onNavigate('vault', event.entityId) : onNavigate('evolution')}>{event.summary}</button></li>)}</ol> : <p>No position has changed yet.</p>}
              <Button variant="ghost" size="sm" onClick={() => onNavigate('evolution')}>See all of it</Button>
            </section>
            <section aria-labelledby="portrait-pressure">
              <h2 id="portrait-pressure">Under pressure now</h2>
              {challengedPositions.length ? <ul>{challengedPositions.map((position) => <li key={position.id}><button type="button" onClick={() => onNavigate('vault', position.id)}>{position.statement || position.title}</button></li>)}</ul> : <p>Nothing you hold is being challenged.</p>}
            </section>
          </div>

          <footer className="noesis-portrait__account"><p>Your email is private and never appears on your public page.</p>{user && <Button type="button" variant="ghost" onClick={handleSignOut}><LogOut aria-hidden="true" />Sign out</Button>}</footer>
        </div>}

        {view === 'mirror' && <ProfileMirror uid={user?.uid ?? REVIEW_WORKSPACE_UID} offline={!user} reviewMode={reviewMode} statement={profile.philosophyStatement} concepts={concepts} practices={practices} positions={positions} livePositions={activePositions} unknowns={openUnknowns} events={thinkingEvents} patterns={thinkingPatterns} onUpdateUnknown={onUpdateUnknown} onUpdatePattern={onUpdateThinkingPattern} onNavigate={onNavigate} />}
        <ProfilePublicPage active={view === 'public'} signedIn={Boolean(user)} fallbackName={user?.displayName} reviewMode={reviewMode} profile={profile} privacy={privacy} identity={derivedIdentity} concepts={rankedConcepts} positions={shareablePositions} works={works} sources={sources} practices={practices.filter((practice) => practice.status === 'active')} beliefHistory={publicBeliefEvents} onSavePrivacy={onSavePrivacy} />

        <Dialog open={shaping} onOpenChange={setShaping}>
          <DialogContent className="noesis-philosophy-dialog max-w-5xl">
        <DialogHeader className="sr-only"><DialogTitle>Shape My Philosophy</DialogTitle></DialogHeader>
            <ShapeMyPhilosophy
              positions={positions}
              concepts={concepts}
              inquiries={inquiries}
              practices={practices}
              links={[]}
              events={thinkingEvents}
              initialStatement={profileDraft.philosophyStatement}
              onSaveStatement={async (statement) => {
                await onSaveProfile({ philosophyStatement: statement });
                setProfileDraft((previous) => ({ ...previous, philosophyStatement: statement }));
                toast({ title: 'Working statement saved', description: 'Saved exactly as you wrote it.' });
              }}
            />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
