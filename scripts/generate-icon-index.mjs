import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const sourcePath = path.resolve('node_modules/simple-icons/data/simple-icons.json');
const targetPath = path.resolve('server/assets/simple-icons-index.json');
const pkgPath = path.resolve('node_modules/simple-icons/package.json');

const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const raw = JSON.parse(readFileSync(sourcePath, 'utf8'));

// Compact tuple format [title, slug, hex, aliases?] keeps the server asset minimal (~145 KB)
const items = raw
  .filter((item) => item && typeof item.title === 'string' && typeof item.slug === 'string' && typeof item.hex === 'string')
  .map((item) => {
    const aliases = [
      ...(Array.isArray(item.aliases?.aka) ? item.aliases.aka : []),
      ...(Array.isArray(item.aliases?.old) ? item.aliases.old : []),
      ...(Array.isArray(item.aliases?.dup) ? item.aliases.dup.map((d) => d?.title).filter(Boolean) : []),
    ].filter(Boolean);
    return aliases.length
      ? [item.title, item.slug.toLowerCase(), item.hex.toUpperCase(), aliases]
      : [item.title, item.slug.toLowerCase(), item.hex.toUpperCase()];
  });

mkdirSync(path.dirname(targetPath), { recursive: true });
writeFileSync(targetPath, JSON.stringify({ version: pkg.version, items }), 'utf8');
console.log(`Generated ${targetPath} (${items.length} icons, v${pkg.version}, ${Math.round(readFileSync(targetPath).length / 1024)} KB)`);
