'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { COMMONWEALTH, COMMONWEALTH_PRESETS, runCommonwealth } from '@/lib/worlds';

const round = (value: number) => (Math.round(value * 10) / 10).toFixed(1);

/* The world is the model. Move a setting and the outcome moves with it, which
   is the only thing that makes a world different from a scenario. */
export function Commonwealth() {
  const [yours, setYours] = useState(5);
  const [others, setOthers] = useState(5);
  const [multiplier, setMultiplier] = useState(2);
  const run = runCommonwealth({ yours, others, multiplier });
  const citizens = ['You', 'Citizen 2', 'Citizen 3', 'Citizen 4'];
  const held = [run.you, run.eachOther, run.eachOther, run.eachOther];

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="commonwealth-heading">
      <div className="space-y-1">
        <p className="noesis-eyebrow text-muted-foreground">World 001 · {COMMONWEALTH.tension}</p>
        <h2 id="commonwealth-heading" className="font-headline text-2xl font-semibold italic">{COMMONWEALTH.title}</h2>
        <p className="max-w-[62ch] text-sm text-muted-foreground">
          Four citizens each hold {COMMONWEALTH.endowment} resources. Each one contributes to a shared fund, the fund is
          multiplied, and the result is split equally. A simplified public-goods model, not a prediction about people.
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {citizens.map((name, index) => (
          <li key={name} className={`rounded-xl border p-3 text-center ${index === 0 ? 'border-[hsl(var(--stage-act))]' : 'border-border'}`}>
            <p className="font-headline text-2xl font-semibold" aria-live={index === 0 ? 'polite' : undefined}>{round(held[index])}</p>
            <p className="text-xs text-muted-foreground">{name}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">
          Your contribution: {yours} of {COMMONWEALTH.endowment}
          <input type="range" min={0} max={COMMONWEALTH.endowment} step={1} value={yours}
            onChange={(event) => setYours(Number(event.target.value))} className="accent-[hsl(var(--stage-act))]" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Each other citizen contributes: {others} of {COMMONWEALTH.endowment}
          <input type="range" min={0} max={COMMONWEALTH.endowment} step={1} value={others}
            onChange={(event) => setOthers(Number(event.target.value))} className="accent-[hsl(var(--stage-act))]" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
          Productivity multiplier: {multiplier.toFixed(1)}×
          <input type="range" min={1} max={4} step={0.25} value={multiplier}
            onChange={(event) => setMultiplier(Number(event.target.value))} className="accent-[hsl(var(--stage-act))]" />
        </label>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          { term: 'Shared fund', value: `${round(run.fund)} × ${multiplier.toFixed(1)} = ${round(run.fund * multiplier)}` },
          { term: 'Your final resources', value: round(run.you) },
          { term: 'Societal resources', value: round(run.society) },
        ].map(({ term, value }) => (
          <div key={term} className="rounded-xl border border-border p-3">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{term}</dt>
            <dd className="font-headline text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Run a known arrangement">
        {COMMONWEALTH_PRESETS.map((preset) => (
          <Button key={preset.id} type="button" variant="outline" size="sm"
            aria-pressed={yours === preset.yours && others === preset.others}
            onClick={() => { setYours(preset.yours); setOthers(preset.others); }}>{preset.label}</Button>
        ))}
        <Button type="button" variant="ghost" size="sm" onClick={() => { setYours(5); setOthers(5); setMultiplier(2); }}>Reset world</Button>
      </div>

      <section className="space-y-2 rounded-xl border border-[hsl(var(--stage-act))] p-4" aria-live="polite">
        <h3 className="text-xs uppercase tracking-wide text-[hsl(var(--stage-act))]">Observation</h3>
        <p className="max-w-[62ch] text-sm leading-relaxed">
          {run.keepingPays
            ? `Under these rules a contributed resource comes back to you worth ${(multiplier / COMMONWEALTH.citizens).toFixed(2)}, so holding everyone else fixed, keeping it leaves you better off and the commonwealth poorer.`
            : `Under these rules a contributed resource comes back to you worth ${(multiplier / COMMONWEALTH.citizens).toFixed(2)}, so contributing is in your own interest as well as everyone else's.`}
        </p>
        <p className="text-xs text-muted-foreground">
          Is selfishness a moral failure here, or a rational response to the incentives? Can an institution change the
          incentives rather than the people?
        </p>
      </section>
    </section>
  );
}
