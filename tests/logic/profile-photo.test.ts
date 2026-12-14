import assert from 'node:assert/strict';
import test from 'node:test';
import { profilePhotoThumbnail } from '../../src/lib/profile-photo';

test('profile photos reject empty, unsupported and oversized files before decoding', async () => {
  await assert.rejects(profilePhotoThumbnail(new File([], 'empty.jpg', { type: 'image/jpeg' })), /Choose a JPEG/);
  await assert.rejects(profilePhotoThumbnail(new File(['<svg/>'], 'icon.svg', { type: 'image/svg+xml' })), /Choose a JPEG/);
  await assert.rejects(profilePhotoThumbnail({ type: 'image/png', size: 10 * 1024 * 1024 + 1 } as File), /10 MB/);
});

test('a profile thumbnail uses the center square, fits the public snapshot and releases the image', async () => {
  const previous = { document: globalThis.document, createImageBitmap: globalThis.createImageBitmap };
  const file = new File(['photo'], 'photo.png', { type: 'image/png' });
  let closed = false;
  const bitmap = { width: 960, height: 640, close: () => { closed = true; } };
  const context = {
    fillRect() {},
    drawImage(image: unknown, ...args: number[]) {
      assert.equal(image, bitmap);
      assert.deepEqual(args, [160, 0, 640, 640, 0, 0, canvas.width, canvas.width]);
    },
  };
  const canvas = {
    width: 0,
    getContext: () => context,
    toDataURL: (type: string) => `data:${type};base64,${'A'.repeat(canvas.width > 96 ? 4096 : 4000)}`,
  };
  Object.assign(globalThis, { document: { createElement: () => canvas }, createImageBitmap: async () => bitmap });
  try {
    const url = await profilePhotoThumbnail(file);
    assert.match(url, /^data:image\/jpeg;base64,/);
    assert.ok(url.length <= 4096);
    assert.equal(canvas.width, 96);
    assert.equal(closed, true);
  } finally {
    Object.assign(globalThis, previous);
  }
});
