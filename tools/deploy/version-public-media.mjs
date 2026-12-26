// Content-versions static public media URLs (?v=<8-char sha1>) in production builds so browsers never hold stale
// images for Cloudflare's 4-hour default TTL, while allowing 1-year immutable caching in public/_headers.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const PUBLIC_MEDIA_DIRS = [
  'fonts', 'sfx', 'captures', 'videos',
  'song-notes', 'fons', 'photo-icons', 'share',
  'jocs/menu', 'jocs/pop', 'jocs/memory', 'jocs/alchemy',
];
export const PUBLIC_MEDIA_FILES = [
  'campanar-valls.svg', 'uaf-logo.jpg',
  'news-lane.jpg', 'news-memory.jpg', 'news-alchemy.jpg',
];

const MEDIA_EXT = /\.(?:webp|png|jpe?g|svg|mp4|woff2|mp3)$/i;
const MEDIA_REF_RE = /(?<![A-Za-z0-9._-])(\/(?:(?:fonts|sfx|captures|videos|song-notes|fons|photo-icons|share|jocs\/(?:menu|pop|memory|alchemy))\/[A-Za-z0-9._/-]+\.(?:webp|png|jpe?g|svg|mp4|woff2|mp3)|news-[a-z0-9-]+\.jpg|campanar-valls\.svg|uaf-logo\.jpg))(?![?A-Za-z0-9._-])/gi;

const shortHash = buf => createHash('sha1').update(buf).digest('hex').slice(0, 8);

export function collectPublicMedia(publicDir) {
  const files = new Map();
  const byDir = new Map();

  const record = relPath => {
    const abs = join(publicDir, relPath);
    if (!existsSync(abs)) return;
    const url = `/${relPath.split(sep).join('/')}`;
    const hash = shortHash(readFileSync(abs));
    files.set(url, hash);
    const dir = url.slice(0, url.lastIndexOf('/') + 1);
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir).push(`${url}:${hash}`);
  };

  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && MEDIA_EXT.test(entry.name)) record(relative(publicDir, full));
    }
  };

  for (const dir of PUBLIC_MEDIA_DIRS) {
    const abs = join(publicDir, dir);
    if (existsSync(abs)) walk(abs);
  }
  for (const file of PUBLIC_MEDIA_FILES) record(file);

  const dirs = {};
  for (const [dir, entries] of byDir) {
    if (dir === '/') continue;
    dirs[dir] = shortHash(entries.sort().join('\n'));
  }
  return { files, dirs };
}

export function versionMediaRefs(text, files) {
  return text.replace(MEDIA_REF_RE, (match, path) => {
    const hash = files.get(path);
    return hash ? `${path}?v=${hash}` : match;
  });
}

export function versionPublicMedia(publicDir = 'public') {
  let media = null;
  const load = () => (media ??= collectPublicMedia(publicDir));
  return {
    name: 'version-public-media',
    apply: 'build',
    config() {
      return { define: { __MEDIA_DIR_HASH__: JSON.stringify(load().dirs) } };
    },
    transform: {
      order: 'pre',
      handler(code, id) {
        return /\.css(?:$|\?)/.test(id) ? { code: versionMediaRefs(code, load().files), map: null } : null;
      },
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return versionMediaRefs(html, load().files);
      },
    },
    generateBundle(_, bundle) {
      const { files } = load();
      for (const item of Object.values(bundle)) {
        if (item.type === 'chunk' && item.fileName.endsWith('.js')) {
          item.code = versionMediaRefs(item.code, files);
        } else if (item.type === 'asset' && typeof item.source === 'string' && /\.(?:css|html)$/.test(item.fileName)) {
          item.source = versionMediaRefs(item.source, files);
        }
      }
    },
  };
}
