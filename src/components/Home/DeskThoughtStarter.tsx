"use client";

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dictation } from '@/components/shared/Dictation';
import { CONCEPT_NAME_WORD_LIMIT, conceptNameFits } from '@/lib/concept-name';
import { DESK_QUESTION_LIMIT, deskInquiryQuestion } from '@/lib/desk-thought';
import { NOESIS_SOLID_DESK_ICONS } from '@/lib/noesis-icons';
import { ReportAiResponse } from '@/components/ai/ReportAiResponse';
import { NoesisAiMark } from '@/components/ai/NoesisAiMark';
import { THOUGHT_DRAFT_LIMIT, thoughtDraftEnvelope } from '@/lib/contextual-ai';

const ThoughtSuggestion = dynamic(() => import('@/components/ai/ContextualAiPanel').then(module => module.ContextualAiDocument), {
  // Without its own placeholder, loading this part replaces the whole page and drops the typed thought.
  loading: () => <p role="status" className="text-sm text-muted-foreground">Loading suggestion</p>,
});

const destinations = [
  { kind: 'inquiry', label: 'Inquiry', cue: 'I have a question I want to answer.' },
  { kind: 'position', label: 'Position', cue: 'I have a stance I want to examine.' },
  { kind: 'concept', label: 'Concept', cue: 'I have an idea I want to define.' },
  { kind: 'experiment', label: 'Experiment', cue: 'I want to try something and see what happens.' },
  { kind: 'work', label: 'Work', cue: 'I want to write or develop this further.' },
] as const;

export type DeskThoughtKind = (typeof destinations)[number]['kind'];

/**
 * Opens on its own button by default. Pass `open` and `onOpenChange` to drive
 * it from somewhere else — the Desk opens it from a single Start menu, so the
 * trigger would be a second way in to the same dialog.
 */
export function DeskThoughtStarter({ onSave, aiEnabled, open: controlledOpen, onOpenChange }: {
  onSave: (kind: DeskThoughtKind, text: string, title: string, prediction?: string) => Promise<void>;
  aiEnabled: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const id = useId();
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = typeof controlledOpen === 'boolean' && typeof onOpenChange === 'function';
  const open = controlled ? controlledOpen : ownOpen;
  const setOpen = controlled ? onOpenChange : setOwnOpen;
  const [step, setStep] = useState<'thought' | 'destination' | 'shape'>('thought');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<DeskThoughtKind | null>(null);
  const [title, setTitle] = useState('');
  const [shapedText, setShapedText] = useState('');
  const [prediction, setPrediction] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [suggestionError, setSuggestionError] = useState(false);
  const aiRequest = useRef<AbortController | null>(null);
  const lock = useRef(false);
  const options = useRef<HTMLFieldSetElement>(null);
  const thought = useRef<HTMLTextAreaElement>(null);
  const shapeHeading = useRef<HTMLHeadingElement>(null);
  const destination = destinations.find(item => item.kind === kind);
  const question = deskInquiryQuestion(shapedText);
  const ready = kind === 'concept' ? conceptNameFits(title)
    : kind === 'inquiry' ? Boolean(question)
    : kind === 'position' || kind === 'experiment' ? Boolean(shapedText.trim())
    : kind === 'work';
  const focusStep = () => (step === 'thought' ? thought.current : step === 'destination' ? options.current : shapeHeading.current)?.focus();
  useEffect(() => {
    if (open) (step === 'thought' ? thought.current : step === 'destination' ? options.current : shapeHeading.current)?.focus();
  }, [open, step]);
  useEffect(() => () => aiRequest.current?.abort(), []);

  function cancelAssistance() {
    aiRequest.current?.abort();
    aiRequest.current = null;
    setAsking(false);
  }

  async function askNoesis() {
    if (!aiEnabled || !text.trim() || aiRequest.current) return;
    const request = new AbortController();
    aiRequest.current = request;
    setAsking(true);
    setSuggestionError(false);
    try {
      const { requestContextualAi } = await import('@/lib/contextual-ai-client');
      const response = await requestContextualAi(thoughtDraftEnvelope(text), request.signal);
      if (!request.signal.aborted) setSuggestion(response.content);
    } catch {
      if (!request.signal.aborted) setSuggestionError(true);
    } finally {
      if (aiRequest.current === request) {
        aiRequest.current = null;
        setAsking(false);
      }
    }
  }

  async function save() {
    if (!kind || !text.trim() || !ready || lock.current) return;
    lock.current = true;
    setSaving(true);
    setError(false);
    try {
      await onSave(kind, kind === 'inquiry' ? question : kind === 'position' || kind === 'experiment' ? shapedText.trim() : text.trim(), title.trim(), prediction.trim());
      setText('');
      setKind(null);
      setTitle('');
      setShapedText('');
      setPrediction('');
      setSuggestion('');
      setSuggestionError(false);
      setStep('thought');
      setOpen(false);
    } catch {
      setError(true);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (lock.current) return;
      if (!next) cancelAssistance();
      setOpen(next);
    }}>
      {!controlled && <DialogTrigger asChild><Button type="button"><NoesisAiMark className="size-4" />Start with a thought</Button></DialogTrigger>}
      <DialogContent className="max-h-[calc(100dvh-2rem)] !block overflow-y-auto" onOpenAutoFocus={event => {
        event.preventDefault();
        focusStep();
      }}>
        <DialogHeader>
          <DialogTitle ref={shapeHeading} tabIndex={-1}>{step === 'thought' ? 'Start with a real thought' : step === 'destination' ? 'What do you want to do with it?' : `Shape your ${destination?.label.toLowerCase()}`}</DialogTitle>
          <DialogDescription>{step === 'thought' ? 'Write what’s on your mind. You don’t need a source to begin.' : step === 'destination' ? 'Pick the closest fit. You can change it before saving.' : 'Review the details before you create the record.'}</DialogDescription>
        </DialogHeader>
        <form className="mt-4 grid gap-4" onSubmit={event => {
          event.preventDefault();
          if (step === 'shape') void save();
          else if (step === 'destination' && kind) setStep('shape');
          else if (step === 'thought' && text.trim()) { cancelAssistance(); setStep('destination'); }
        }}>
          {step !== 'thought' && <details className="min-w-0 border-s-2 border-border ps-3 text-sm"><summary className="cursor-pointer font-medium">Original thought</summary><p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{text}</p></details>}
          {step === 'destination' ? (
            <>
              <fieldset ref={options} tabIndex={-1} disabled={saving} className="grid gap-2 outline-none" aria-label="Collection">
                {destinations.map(item => {
                  const Icon = NOESIS_SOLID_DESK_ICONS[item.kind === 'experiment' ? 'practice' : item.kind];
                  return (
                    <label key={item.kind} data-tone={item.kind === 'experiment' ? 'practice' : item.kind} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-panel)] border border-border px-3 py-2 has-[:checked]:border-accent has-[:checked]:bg-accent/10">
                      <input type="radio" name={id} checked={kind === item.kind} onChange={() => {
                        setKind(item.kind); setTitle(''); setPrediction(''); setError(false);
                        setShapedText(item.kind === 'inquiry' ? deskInquiryQuestion(text) : '');
                      }} className="accent-[hsl(var(--accent))]" />
                      <Icon className="size-5 shrink-0 text-tone" aria-hidden="true" />
                      <span className="min-w-0"><strong className="block text-sm">{item.label}</strong><span className="block text-xs text-muted-foreground">{item.cue}</span></span>
                    </label>
                  );
                })}
              </fieldset>
              <div className="flex flex-wrap justify-between gap-2">
                <Button type="button" variant="ghost" onClick={() => setStep('thought')}><ArrowLeft className="size-4" aria-hidden="true" />Edit thought</Button>
                <Button type="submit" disabled={!destination}>Continue<ArrowRight className="size-4" aria-hidden="true" /></Button>
              </div>
            </>
          ) : step === 'shape' ? (
            <>
              <Dictation key={kind} label="Dictate" className="grid gap-3">
                {kind === 'inquiry' && <label className="grid gap-1.5 text-sm font-medium">
                  What question do you want to answer?
                  <Textarea aria-label="Inquiry question" rows={3} maxLength={DESK_QUESTION_LIMIT} value={shapedText} onChange={e => setShapedText(e.target.value)} disabled={saving} placeholder="What do I want to understand about this?" />
                  <span className="text-xs text-muted-foreground">Write one question. If you&apos;re naming an idea instead, choose Concept.</span>
                </label>}
                {(kind === 'position' || kind === 'experiment') && <label className="grid gap-1.5 text-sm font-medium">
                  {kind === 'position' ? 'What claim do you want to stand behind?' : 'What action will you try?'}
                  <Textarea rows={3} maxLength={THOUGHT_DRAFT_LIMIT} value={shapedText} onChange={e => setShapedText(e.target.value)} disabled={saving} />
                </label>}
                {kind === 'experiment' && <label className="grid gap-1.5 text-sm font-medium">
                  What do you expect to happen? (optional)
                  <Textarea rows={2} maxLength={THOUGHT_DRAFT_LIMIT} value={prediction} onChange={e => setPrediction(e.target.value)} disabled={saving} />
                </label>}
                {(kind === 'concept' || kind === 'work') && <label className="grid gap-1.5 text-sm font-medium">
                  {kind === 'concept' ? 'What idea do you want to name?' : 'What will you call this draft? (optional)'}
                  <Input maxLength={80} value={title} onChange={e => setTitle(e.target.value)} disabled={saving} aria-invalid={kind === 'concept' && !!title.trim() && !conceptNameFits(title)} />
                  {kind === 'concept' && <span className="text-xs text-muted-foreground">Use up to {CONCEPT_NAME_WORD_LIMIT} words. Your original thought becomes the working definition.</span>}
                </label>}
              </Dictation>
              {error && <p role="alert" className="text-sm text-destructive">Your thought is still here. Try saving again.</p>}
              <div className="flex flex-wrap justify-between gap-2">
                <Button type="button" variant="ghost" disabled={saving} onClick={() => setStep('destination')}><ArrowLeft className="size-4" aria-hidden="true" />Change collection</Button>
                <Button type="submit" disabled={!destination || !ready || saving}>{saving ? 'Saving...' : `Create ${destination?.label.toLowerCase()}`}</Button>
              </div>
            </>
          ) : (
            <>
              <Dictation label="Dictate thought"><label className="grid gap-2 text-sm font-medium">
                Your thought
                <Textarea ref={thought} rows={4} maxLength={THOUGHT_DRAFT_LIMIT} value={text} onChange={event => {
                  cancelAssistance();
                  setSuggestion('');
                  setSuggestionError(false);
                  setText(event.target.value);
                  setKind(null);
                  setTitle('');
                  setShapedText('');
                  setPrediction('');
                }} />
              </label></Dictation>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {aiEnabled && <Button type="button" variant="outline" aria-describedby={`${id}-ai-context`}
                  disabled={!text.trim() || asking} onClick={() => void askNoesis()}>
                  <NoesisAiMark className="size-5" />{asking ? 'Asking Noesis...' : 'Ask Noesis'}
                </Button>}
                <Button type="submit" disabled={!text.trim()}>Continue<ArrowRight className="size-4" aria-hidden="true" /></Button>
              </div>
              {aiEnabled && <p id={`${id}-ai-context`} className="text-right text-xs text-muted-foreground">For a longer thought, try Ask Noesis to find a starting point. It only receives this thought.</p>}
              {aiEnabled && suggestionError && <p role="alert" className="text-sm text-muted-foreground">Noesis AI could not respond. You can still continue with your thought.</p>}
              {aiEnabled && suggestion && (
                <section aria-label="AI suggestion" aria-live="polite" className="min-w-0 space-y-2 border-s-2 border-border ps-3 [overflow-wrap:anywhere]">
                  <h3 className="text-sm font-semibold">AI suggestion</h3>
                  <ThoughtSuggestion content={suggestion} />
                  <ReportAiResponse content={suggestion} />
                </section>
              )}
            </>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
