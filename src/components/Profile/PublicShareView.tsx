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
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-5xl">
        <PublicHeader example={Boolean(profileHref)} />
        {!map ? <a href={href} className="inline-flex min-h-11 items-center text-sm text-accent underline">Back to shared map</a>
          : profileHref && <a href={profileHref} className="inline-flex min-h-11 items-center text-sm text-accent underline">Back to sample profile</a>}
        <h1 className="break-words py-6 font-headline text-4xl font-semibold italic">{data.title}</h1>
        {map ? <PublicShareMap projection={data} href={href} /> : (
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
