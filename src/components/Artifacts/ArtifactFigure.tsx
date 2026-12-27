import type { ArtifactFigureShape } from '@/lib/artifact-figure';

/* An Artifact's constellation, drawn in a box from -190 to 190. The caller
   supplies the svg, so one drawing serves the map, shelf, editor and poster.
   'stars' is the far view: the stars joined by lines, the first nine bright.
   'full' is the engraved figure with a star on every record's part. */
export function ArtifactFigure({ shape, detail = 'full' }: { shape: ArtifactFigureShape; detail?: 'stars' | 'full' }) {
  const { ink, faint, lit, bones, joints, stars } = shape;
  const weight = shape.bold ? 1.75 : 1;
  const far = detail === 'stars';
  return (
    <>
      {far ? (
        <>
          <path d={bones.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')} fill="none" stroke={ink}
            strokeOpacity={0.62} strokeWidth={1.3 * weight} strokeLinecap="round" />
          {joints.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r={2.2} fill={ink} fillOpacity={0.8} />)}
        </>
      ) : (
        <>
          {faint.map(({ d, opacity, fill, width }, index) => (
            <path key={index} d={d} fill={fill ? ink : 'none'} fillOpacity={fill * 1.2} stroke={ink}
              strokeOpacity={opacity * 0.8} strokeWidth={width * 0.75 * weight} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {lit.map(({ key, d, fill }) => (
            <path key={key} d={d} fill={ink} fillOpacity={fill} stroke={ink} strokeWidth={1.15 * weight}
              strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </>
      )}
      {stars.map(({ key, x, y, main, rank }) => {
        const r = far ? main ? 5 : rank < 9 ? 4 : 2.2 : 2.6;
        return (
          <g key={key} transform={`translate(${x} ${y})`} opacity={far && rank > 8 ? 0.7 : undefined}>
            {main && <path d={SPIKE} transform={`scale(${r})`} fill={ink} fillOpacity={0.75} />}
            <circle r={r * 2.6} fill={ink} fillOpacity={0.16} />
            <circle r={r * 1.5} fill={ink} fillOpacity={0.3} />
            <circle r={r * 0.72} fill="#fffaf0" />
          </g>
        );
      })}
    </>
  );
}

const SPIKE = 'M0 -4.2L.42 -.42L4.2 0L.42 .42L0 4.2L-.42 .42L-4.2 0L-.42 -.42Z';
