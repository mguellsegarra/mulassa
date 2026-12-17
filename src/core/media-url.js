// Appends ?v=<dir-hash> to dynamic public media URLs in production builds (tools/deploy/version-public-media.mjs).
const MEDIA_DIRS = typeof __MEDIA_DIR_HASH__ !== 'undefined' ? __MEDIA_DIR_HASH__ : null;

export function mediaUrl(path) {
  if (!MEDIA_DIRS || typeof path !== 'string' || path.includes('?')) return path;
  const v = MEDIA_DIRS[path.slice(0, path.lastIndexOf('/') + 1)];
  return v ? `${path}?v=${v}` : path;
}
