import { readdirSync, readFileSync } from 'node:fs';
import { mergePacks, normalizeWord, validatePack, type Pack, type PackProblem } from '../src/game';

const packDir = new URL('../content/packs/', import.meta.url);
const blocklist = readFileSync(new URL('./blocklist.txt', import.meta.url), 'utf8')
  .split('\n')
  .map((l) => l.trim().toLowerCase())
  .filter((l) => l.length > 0);

const files = readdirSync(packDir)
  .filter((f) => f.endsWith('.json') && f !== 'core.json')
  .sort();

let failed = false;
const fail = (where: string, message: string) => {
  failed = true;
  console.error(`ERROR ${where}: ${message}`);
};
const reportAll = (where: string, problems: PackProblem[]) => {
  for (const p of problems) fail(p.categoryId ? `${where}/${p.categoryId}` : where, p.message);
};

const packs: Pack[] = files.map((f) => JSON.parse(readFileSync(new URL(f, packDir), 'utf8')) as Pack);

for (const pack of packs) reportAll(pack.id, validatePack(pack, { allowExternalRefs: true }));

if (packs.length > 0) {
  try {
    reportAll('merged', validatePack(mergePacks(packs)));
  } catch (e) {
    fail('merged', (e as Error).message);
  }
}

for (const pack of packs) {
  for (const cat of pack.categories) {
    for (const text of [cat.name, ...cat.words]) {
      const norm = normalizeWord(text);
      // A stem matches at the start of a word, so "grape" does not trip "rape".
      const hit = blocklist.find((stem) => norm.split(/[^\p{L}]+/u).some((w) => w.startsWith(stem)));
      if (hit) fail(`${pack.id}/${cat.id}`, `"${text}" matches blocklist entry "${hit}"`);
    }
  }
}

for (const pack of packs) {
  const counts = pack.categories.map((c) => c.words.length);
  const all = pack.categories.flatMap((c) => c.words);
  const longest = all.reduce((a, b) => (b.length > a.length ? b : a), '');
  console.log(
    `${pack.id}: ${pack.categories.length} categories, ${all.length} words, ` +
      `per category ${Math.min(...counts)}-${Math.max(...counts)}, longest "${longest}" (${longest.length})`,
  );
}

if (failed) process.exit(1);
console.log('content OK');
