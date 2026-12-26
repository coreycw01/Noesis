function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error || '');
}

export function noesisUserError(error: unknown, fallback: string) {
  const message = errorText(error);
  const lower = message.toLowerCase();

  if (!message) return fallback;
  if (error instanceof Error && error.name === 'WorkspaceRecordChangedError') return message;
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('too many requests') || lower.includes('quota')) {
    return 'The service is temporarily rate-limited. Your data is still saved; try again shortly.';
  }
  if (lower.includes('permission') || lower.includes('unauthorized') || lower.includes('not authorized')) {
    return 'Your account cannot do that right now. Sign out and back in, then try again.';
  }
  if (lower.includes('app verification') || lower.includes('app_check') || lower.includes('app check')) {
    return 'Noesis could not verify this app. Reload and try again.';
  }
  if (lower.includes('api key') || lower.includes('api_key') || lower.includes('apikey') || lower.includes('credential')) {
    return 'This feature is not available right now. Try again later.';
  }
  if (lower.includes('network') || lower.includes('fetch') || lower.includes('timeout')) {
    return 'Noesis could not reach the service in time. Your workspace data was not changed by this failed request.';
  }
  if (lower.includes('private') || lower.includes('localhost') || lower.includes('internal') || lower.includes('metadata')) {
    return 'Noesis blocked that URL because it is not a public source. Use a public http or https link.';
  }

  return fallback;
}
