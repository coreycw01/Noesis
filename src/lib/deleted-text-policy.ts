/** One switch for the removal itself and for what the privacy pages say about it. */
export function removesExpiredDeletedText() {
  return process.env.NOESIS_REMOVE_EXPIRED_DELETED_TEXT === 'true';
}
