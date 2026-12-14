export const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
// The public profile's optional avatarUrl has the same limit in firestore.rules.
const MAX_AVATAR_LENGTH = 4096;

export async function profilePhotoThumbnail(file: File): Promise<string> {
  if (!PROFILE_PHOTO_TYPES.includes(file.type) || !file.size) {
    throw new Error('Choose a JPEG, PNG or WebP photo.');
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose a photo up to 10 MB.');
  if (typeof createImageBitmap !== 'function') throw new Error('This browser cannot prepare a profile photo.');

  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Could not read that photo. Try another image.');
  });
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context || !side) throw new Error('Could not prepare this photo.');

    // Re-encode only the center crop. The original file and its metadata stay local.
    for (const size of [128, 96, 72, 48]) {
      canvas.width = canvas.height = size;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size, size);
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      for (const quality of [0.85, 0.7, 0.55]) {
        const url = canvas.toDataURL('image/jpeg', quality);
        if (url.startsWith('data:image/jpeg;base64,') && url.length <= MAX_AVATAR_LENGTH) return url;
      }
    }
    throw new Error('Could not fit this photo into your profile. Try another image.');
  } finally {
    image.close();
  }
}
