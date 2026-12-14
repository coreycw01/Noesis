'use client';

import { COMMONWEALTH, type CommonwealthRun } from '@/lib/worlds';

const YOU = 'hsl(var(--stage-act))';
const OTHER = 'hsl(var(--stage-more))';
const POOL = 'hsl(var(--stage-encounter))';
const round = (value: number) => (Math.round(value * 10) / 10).toFixed(1);

/* Where the resources actually go. Every width here is the model's own number,
   so moving a setting moves the picture: what each citizen keeps back, what
   rises into the shared fund, what the fund becomes once it is multiplied, and
   what comes back down in four equal shares. */
export function CommonwealthFlow({ yours, others, multiplier, run }: {
  yours: number; others: number; multiplier: number; run: CommonwealthRun;
}) {
  const { citizens, endowment } = COMMONWEALTH;
  const width = 640;
  const height = 300;
  const grown = run.fund * multiplier;
  /* One scale for everything, so a band's width can be compared with any
     other band's: the widest thing the world can hold is every resource,
     multiplied. */
  const span = endowment * citizens * 4;
  const unit = (width - 80) / span;
  const poolWidth = Math.max(grown * unit, 2);
  const poolLeft = (width - poolWidth) / 2;
  const column = (width - 40) / citizens;

  const people = Array.from({ length: citizens }, (_, index) => {
    const mine = index === 0;
    const gave = mine ? yours : others;
    return {
      index, mine,
      name: mine ? 'You' : `Citizen ${index + 1}`,
      gave,
      kept: endowment - gave,
      ends: mine ? run.you : run.eachOther,
      tone: mine ? YOU : OTHER,
      x: 20 + column * index + column / 2,
    };
  });

  return (
    <figure className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto w-full max-w-2xl" role="img"
        aria-label={`Each citizen keeps part of their ${endowment} resources and contributes the rest. The shared fund of ${round(run.fund)} is multiplied by ${multiplier.toFixed(1)} to ${round(grown)} and split four ways, ${round(run.share)} each.`}>
        {/* What rises: one band per citizen, as wide as what they gave. */}
        {people.map(({ index, gave, tone, x }) => gave > 0 && (
          <path key={`gave-${index}`} d={`M${x - gave * unit / 2} 214 L${x + gave * unit / 2} 214 L${poolLeft + poolWidth * ((index + 1) / citizens) - 2} 86 L${poolLeft + poolWidth * (index / citizens) + 2} 86 Z`}
            fill={tone} fillOpacity={0.16} />
        ))}
        {/* What comes back: four equal shares out of the multiplied fund. */}
        {people.map(({ index, tone, x }) => run.share > 0 && (
          <path key={`back-${index}`} d={`M${poolLeft + poolWidth * (index / citizens) + 2} 86 L${poolLeft + poolWidth * ((index + 1) / citizens) - 2} 86 L${x + run.share * unit / 2} 214 L${x - run.share * unit / 2} 214 Z`}
            fill={tone} fillOpacity={0.34} />
        ))}

        {/* The fund, before and after it is multiplied. */}
        <rect x={poolLeft} y={56} width={poolWidth} height={28} rx={3} fill={POOL} fillOpacity={0.22} stroke={POOL} strokeOpacity={0.6} />
        <rect x={(width - Math.max(run.fund * unit, 2)) / 2} y={56} width={Math.max(run.fund * unit, 2)} height={28} rx={3} fill={POOL} fillOpacity={0.55} />
        <text x={width / 2} y={44} textAnchor="middle" className="fill-muted-foreground text-[11px]">
          Shared fund {round(run.fund)} × {multiplier.toFixed(1)} = {round(grown)}
        </text>

        {/* The citizens, each a bar of what they end up holding. */}
        {people.map(({ index, name, kept, ends, tone, x, mine }) => {
          const bar = Math.max(ends * unit, 2);
          return (
            <g key={`citizen-${index}`}>
              {/* What they held back, then the share that came back, laid end
                  to end with a gap so the two parts of a holding stay apart. */}
              <rect x={x - bar / 2} y={214} width={Math.max(kept * unit, 0)} height={22} rx={3}
                fill={tone} fillOpacity={mine ? 0.9 : 0.55} />
              <rect x={x - bar / 2 + kept * unit + (kept > 0 ? 2 : 0)} y={214}
                width={Math.max(bar - kept * unit - (kept > 0 ? 2 : 0), 0)} height={22} rx={3}
                fill={tone} fillOpacity={mine ? 0.42 : 0.26} />
              <text x={x} y={256} textAnchor="middle" className="fill-foreground text-[13px] font-semibold">{round(ends)}</text>
              <text x={x} y={274} textAnchor="middle" className="fill-muted-foreground text-[11px]">{name}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Rising bands are what each citizen contributed; falling bands are the equal share of {round(run.share)} that comes
        back. Each citizen&rsquo;s bar is what they held back, then the share they were given.
      </figcaption>
    </figure>
  );
}
