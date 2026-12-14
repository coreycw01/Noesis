import type { Media, MediaType } from './types';

const APA_MEDIA_LABELS: Partial<Record<MediaType, string>> = {
  audiobook: 'Audiobook',
  podcast: 'Audio podcast',
  video: 'Video',
  movie: 'Film',
  course: 'Course',
  lecture: 'Lecture',
  documentary: 'Documentary',
  interview: 'Interview',
  conversation: 'Conversation',
};

function terminalPeriod(value: string) {
  const trimmed = value.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function sourceCreator(source: Media) {
  const creators = (source.creators || []).map((creator) => creator.trim()).filter(Boolean);
  if (creators.length) return creators.join(', ');
  return source.creator?.trim() || 'Unknown author';
}

export function publicationYear(source: Media) {
  const year = source.year?.trim();
  const bce = year?.match(/^-(\d+)$/);
  if (bce) return `${bce[1]} BCE`;
  return year || 'n.d.';
}

function sourceLocator(source: Media) {
  if (source.doi) return source.doi.startsWith('http') ? source.doi : `https://doi.org/${source.doi.replace(/^doi:\s*/i, '')}`;
  return source.url?.trim() || '';
}

export function apaCitation(source: Media) {
  const creator = sourceCreator(source);
  const year = publicationYear(source);
  const title = source.title.trim();
  const mediaLabel = APA_MEDIA_LABELS[source.type];
  const publisher = source.publisher?.trim() || source.platform?.trim() || '';
  const locator = sourceLocator(source);
  return [
    `${creator} (${year}). ${mediaLabel ? `${title} [${mediaLabel}].` : terminalPeriod(title)}`,
    publisher ? terminalPeriod(publisher) : '',
    locator,
  ].filter(Boolean).join(' ');
}

export function sourceWebsite(source: Media) {
  const doi = (source.doi || source.externalIds?.doi || '').trim().replace(/^doi:\s*/i, '');
  const doiUrl = /^10\.\d+\/.+/.test(doi) ? `https://doi.org/${doi}` : doi;
  for (const candidate of [source.url, source.externalIds?.url, doiUrl]) {
    if (!candidate?.trim()) continue;
    try {
      const url = new URL(candidate.trim());
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch {
      // Older records can contain a free-text locator.
    }
  }
  return null;
}
