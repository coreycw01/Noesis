import { ApiError } from './api-error';

export function unreadableLinkError(error: unknown) {
  if (error instanceof ApiError) return error;
  return new ApiError(422, 'Noesis could not read that page. Check the link, or enter the source details yourself.', 'page_unreadable');
}
