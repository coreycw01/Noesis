import { FIGURE_NAMES } from '@/lib/artifact-figure';
import { countOf } from '@/lib/artifact-map-records';
import { PublicArtifactMap } from './PublicArtifactMap';
import { PublicHeader } from './PublicProfileView';
import { PublicShareMap } from './PublicShareMap';
import { ReportPublicPage } from './ReportPublicPage';
import type { PublicProjection, PublicRecordDetail } from '@/lib/product-sharing';

export function PublicShareView({ data, href, profileHref }: {
  data: PublicProjection | PublicRecordDetail;
  href: string;
  profileHref?: string;
}) {
  const map = 'records' in data;
  const figure = map ? data.figure : undefined;
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className={`mx-auto ${figure ? 'max-w-6xl' : 'max-w-5xl'}`}>
        <PublicHeader example={Boolean(profileHref)} />
        {!map ? <a href={href} className="inline-flex min-h-11 items-center text-sm text-accent underline">Back to shared map</a>
          : profileHref && <a href={profileHref} className="inline-flex min-h-11 items-center text-sm text-accent underline">Back to sample profile</a>}
        {map && figure ? (
          <>
            <h1 className="pt-6 font-headline text-3xl font-semibold italic leading-tight [overflow-wrap:anywhere] sm:text-4xl">{data.title}</h1>
            <p className="pb-5 pt-1.5 text-sm leading-6 text-muted-foreground">
              {/* Said for someone who has never seen one. */}
              {figure.parts.length ? <>{article(FIGURE_NAMES[figure.figure].toLowerCase())} drawn from {countOf(figure.parts.length, 'record')} of someone’s thinking. Each star is one record.{data.records.length > 0 && ' Choose a marked one to read it.'}</>
                : 'None of its records are open to read at the moment.'}
            </p>
            <PublicArtifactMap projection={{ ...data, figure }} href={href} />
          </>
        ) : <h1 className="break-words py-6 font-headline text-4xl font-semibold italic">{data.title}</h1>}
        {map ? !figure && <PublicShareMap projection={data} href={href} /> : (
          <article className="max-w-2xl space-y-4 rounded-xl border border-border bg-card p-5">
            <p className="text-sm capitalize text-muted-foreground">{data.type}</p>
            {data.contentHtml ? <div className="space-y-3 break-words leading-7" dangerouslySetInnerHTML={{ __html: data.contentHtml }} />
              : <p className="whitespace-pre-wrap break-words leading-7">{data.definition || data.summary || 'This record has no published text.'}</p>}
          </article>
        )}
        {!profileHref && href.startsWith('/share/') && <div className="mt-8"><ReportPublicPage target={href} /></div>}
      </div>
    </main>
  );
}

const article = (word: string) => `${/^[aeiou]/.test(word) ? 'An' : 'A'} ${word}`;
