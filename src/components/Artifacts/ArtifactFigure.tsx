import type { ArtifactFigureShape } from '@/lib/artifact-figure';

/* An Artifact's constellation, drawn in a box from -190 to 190. The caller
   supplies the svg, so one drawing serves the map, shelf, editor and poster.
   'stars' is the far view: the stars joined by lines, the first nine bright.
   'full' is the engraved figure with a star on every record's part.
   A part not earned yet is a dashed outline with an open ring for its star.
   `weight` thickens or thins every line and star, so a figure drawn very small
   or very large keeps the same hand. `marked` names each
   record's part and star in the page, so the editor can draw a new one in. Keep
   it out of anything saved or shared, because the names hold record IDs. */
export function ArtifactFigure({ shape, detail = 'full', weight: hand = 1, marked = false }: {
  shape: ArtifactFigureShape; detail?: 'stars' | 'full'; weight?: number; marked?: boolean;
}) {
  const { ink, faint, lit, bones, joints, stars, unlit } = shape;
  const weight = (shape.bold ? 1.75 : 1) * hand;
  const far = detail === 'stars';
  return (
    <>
      {far ? (
        <>
          <path d={bones.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')} fill="none" stroke={ink}
            strokeOpacity={0.62} strokeWidth={1.3 * weight} strokeLinecap="round" />
          {joints.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r={2.2 * Math.sqrt(hand)} fill={ink} fillOpacity={0.8} />)}
        </>
      ) : (
        <>
          {faint.map(({ d, opacity, fill, width }, index) => (
            <path key={index} d={d} fill={fill ? ink : 'none'} fillOpacity={fill * 1.2} stroke={ink}
              strokeOpacity={opacity * 0.8} strokeWidth={width * 0.75 * weight} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {lit.map(({ key, d, fill }) => unlit?.has(key) ? (
            <path key={key} data-part={marked ? key : undefined} d={d} fill="none" stroke={ink} strokeWidth={0.8 * weight} strokeOpacity={0.5}
              strokeDasharray={`${1.6 * weight} ${2.6 * weight}`} strokeLinejoin="round" />
          ) : (
            <path key={key} data-part={marked ? key : undefined} d={d} fill={ink} fillOpacity={fill} stroke={ink} strokeWidth={1.15 * weight}
              strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </>
      )}
      {stars.map(({ key, x, y, main, rank }) => {
        if (unlit?.has(key)) return (
          <circle key={key} data-star={marked ? key : undefined} cx={x} cy={y} r={(far ? 2.2 : 1.9) * hand} fill="none" stroke={ink} strokeOpacity={0.7} strokeWidth={0.7 * hand} />
        );
        const r = (far ? main ? 5 : rank < 9 ? 4 : 2.2 : 2.6) * hand;
        return (
          <g key={key} data-star={marked ? key : undefined} transform={`translate(${x} ${y})`} opacity={far && rank > 8 ? 0.7 : undefined}>
            {main && <path d={SPIKE} transform={`scale(${r})`} fill={ink} fillOpacity={0.75} />}
            <circle r={r * 2.6} fill={ink} fillOpacity={0.16} />
            <circle r={r * 1.5} fill={ink} fillOpacity={0.3} />
            <circle r={r * 0.72} fill="#fffaf0" className="noesis-figure-core" />
          </g>
        );
      })}
    </>
  );
}

/* The connections the person wrote, as dotted lines between their two stars.
   They keep one thickness however large the figure is, unless `weight` is given:
   then they grow with it, as a saved picture needs. */
export function ArtifactFigureLinks({ shape, links, selected, weight }: {
  shape: ArtifactFigureShape; links: readonly { id: string; from: string; to: string }[]; selected?: string; weight?: number;
}) {
  const stars = new Map(shape.stars.map((star) => [star.key, star]));
  return links.map(({ id, from, to }) => {
    const a = stars.get(from), b = stars.get(to);
    if (!a || !b) return null;
    const lit = selected === from || selected === to;
    return <path key={id} d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + (b.y - a.y) * 0.18} ${(a.y + b.y) / 2 - (b.x - a.x) * 0.18} ${b.x} ${b.y}`}
      fill="none" stroke="#fff2cf" className="noesis-figure-link" strokeOpacity={selected ? lit ? 0.95 : 0.25 : 0.7} strokeWidth={(lit ? 2 : 1.5) * (weight ?? 1)}
      strokeDasharray={weight ? `${weight} ${weight * 6}` : '1 6'} strokeLinecap="round" vectorEffect={weight ? undefined : 'non-scaling-stroke'} />;
  });
}

const SPIKE = 'M0 -4.2L.42 -.42L4.2 0L.42 .42L0 4.2L-.42 .42L-4.2 0L-.42 -.42Z';
