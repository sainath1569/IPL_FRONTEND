import { api } from './api.js';

/** Shrinks an image in the browser so uploads stay small (server limit 1 MB). */
export async function compressImage(file, maxSide = 1280, quality = 0.82) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  const type = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
  let blob = await new Promise((r) => canvas.toBlob(r, type, quality));
  if (blob.size > 950_000) blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.6));
  return blob;
}

/** Compress + upload. Returns the fileId. `maxSide` 512 is plenty for logos. */
export async function uploadImage(file, maxSide = 1280) {
  const blob = await compressImage(file, maxSide);
  const form = new FormData();
  form.append('file', blob, file.name.replace(/\.\w+$/, '') + (blob.type === 'image/webp' ? '.webp' : '.jpg'));
  const { fileId } = await api.post('/files', form);
  return fileId;
}
