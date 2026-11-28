export function extractApiError(err, fallback = 'Something went wrong. Please try again.') {
  const message = err?.data?.statusMessage
    || err?.data?.message
    || err?.statusMessage
    || '';
  if (message && typeof message === 'string' && !message.includes('\n')) {
    return message;
  }
  return fallback;
}

export function slugifyClient(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}
