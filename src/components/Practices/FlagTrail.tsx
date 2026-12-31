import { localDateKey } from '@/lib/calendar';

/** The figure from the Practice Path, feet on y=51 and centred on x=0. With characters off, a plain marker stands there. */
export function Walker({ className }: { className?: string }) {
  return <><path className="noesis-character-off" d="M1 38l6 6.5-6 6.5-6-6.5Z" fill="currentColor" stroke="none" /><g className={`noesis-character ${className ?? ''}`} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <circle cx="1" cy="17" r="4" fill="currentColor" stroke="none" />
    <path d="M0 25-3 36m3-11 5 7 6 1M0 25l-5 6-5 1" />
    <path className="noesis-practice-trail__rear" d="m-3 36-3 8-7 5" />
    <path className="noesis-practice-trail__front" d="m-3 36 8 5 5 8h3" />
  </g></>;
}

const shift = (day: string, by: number) => { const date = new Date(`${day}T12:00:00`); date.setDate(date.getDate() + by); return localDateKey(date); };

/** The days a trail shows: up to a fortnight, ending today, or a short run's own days with the ones still to come. */
export function trailDays(today: string, startDate?: string, runDays?: number, most = 14): string[] {
  const start = startDate && /^\d{4}-\d{2}-\d{2}/.test(startDate) ? startDate.slice(0, 10) : shift(today, -6);
  let first = start > today ? today : start;
  if (first < shift(today, 1 - most)) first = shift(today, 1 - most);
  const last = runDays ? shift(start, runDays - 1) : today;
  const days: string[] = [];
  for (let day = first; days.length < most && (day <= today || day <= last); day = shift(day, 1)) days.push(day);
  while (days.length < 7) days.push(shift(days[days.length - 1], 1));
  return days;
}

/**
 * A practice's days as a trail. Every day kept has a flag planted in it; a day
 * without one was missed, and the bare hole shows. The walker stands at today
 * and plants its flag when the day is checked in.
 */
export function FlagTrail({ kept, days, today, planted = false }: { kept: readonly string[]; days: readonly string[]; today: string; planted?: boolean }) {
  const flags = new Set(kept.map((day) => day.slice(0, 10)));
  const past = days.filter((day) => day < today || (day === today && flags.has(day)));
  const count = past.filter((day) => flags.has(day)).length;
  return (
    <div className="noesis-flag-trail" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }} role="img"
      aria-label={`${count} ${count === 1 ? 'flag' : 'flags'} planted, ${past.length - count} ${past.length - count === 1 ? 'day' : 'days'} missed${flags.has(today) ? '' : ', today still open'}`}>
      {days.map((day) => {
        const state = flags.has(day) ? 'kept' : day < today ? 'missed' : day === today ? 'open' : 'ahead';
        const date = new Date(`${day}T12:00:00`);
        return (
          <span key={day} data-state={state} data-today={day === today || undefined} data-planted={(planted && day === today) || undefined}
            title={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}: ${{ kept: 'checked in', missed: 'missed', open: 'not checked in yet', ahead: 'still to come' }[state]}`}>
            <svg viewBox="-13 4 34 54" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
              <path className="noesis-flag-trail__ground" d="M-13 51H21" />
              {state === 'kept' ? <g className="noesis-flag-trail__flag"><path className="noesis-flag-trail__cloth" d="M10 9h-19l5 6-5 6h19Z" /><path className="noesis-flag-trail__pole" d="M10 51V8" /></g>
                : state === 'missed' ? <><path className="noesis-flag-trail__gone" d="M10 47V14" /><ellipse className="noesis-flag-trail__hole" cx="10" cy="51" rx="4.5" ry="1.8" /></>
                : state === 'ahead' ? <circle className="noesis-flag-trail__ahead" cx="10" cy="51" r="1.8" /> : null}
              {day === today && <g transform={state === 'kept' ? 'translate(-4 0)' : 'translate(4 0)'}><Walker className="noesis-flag-trail__walker" /></g>}
            </svg>
            <small aria-hidden="true">{date.toLocaleDateString(undefined, { weekday: 'narrow' })}</small>
          </span>
        );
      })}
    </div>
  );
}
