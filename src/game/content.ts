export interface PackCategory {
  id: string; // kebab-case, unique in pack
  name: string; // shown on the category card
  words: string[]; // 8-24 entries; letters, spaces, hyphens, apostrophes
  tags?: string[];
  excludeWith?: string[]; // category ids that must not appear in the same deal
}

export interface Pack {
  id: string;
  name: string;
  version: number;
  categories: PackCategory[];
}

export interface PackProblem {
  categoryId?: string;
  message: string;
}

export const MIN_WORDS = 8;
export const MAX_WORDS = 24;
export const MAX_WORD_LENGTH = 12;

const WORD_CHARS = /^[\p{L} '-]+$/u;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}

export interface ValidateOptions {
  /** Do not report excludeWith references to ids outside this pack. */
  allowExternalRefs?: boolean;
}

export function mergePacks(packs: Pack[], id = 'merged'): Pack {
  const seen = new Set<string>();
  const categories: PackCategory[] = [];
  for (const p of packs) {
    for (const cat of p.categories) {
      if (seen.has(cat.id)) throw new Error(`duplicate category id "${cat.id}" across packs`);
      seen.add(cat.id);
      categories.push(cat);
    }
  }
  return { id, name: id, version: 1, categories };
}

export function validatePack(pack: Pack, options: ValidateOptions = {}): PackProblem[] {
  const problems: PackProblem[] = [];
  const report = (categoryId: string | undefined, message: string) =>
    problems.push(categoryId === undefined ? { message } : { categoryId, message });

  const byId = new Map<string, PackCategory>();
  for (const cat of pack.categories) {
    if (byId.has(cat.id)) report(cat.id, `duplicate category id "${cat.id}"`);
    else byId.set(cat.id, cat);
  }

  const owners = new Map<string, PackCategory[]>(); // normalised word -> categories using it
  for (const cat of pack.categories) {
    if (!KEBAB.test(cat.id)) report(cat.id, `id "${cat.id}" is not kebab-case`);
    if (cat.words.length < MIN_WORDS || cat.words.length > MAX_WORDS) {
      report(cat.id, `has ${cat.words.length} words; expected ${MIN_WORDS}-${MAX_WORDS}`);
    }
    const seen = new Set<string>();
    for (const word of cat.words) {
      if (word.length === 0 || word.trim().length === 0) {
        report(cat.id, 'contains an empty word');
        continue;
      }
      if (word !== word.trim()) {
        report(cat.id, `word "${word}" is not trimmed`);
      }
      if (word.includes('  ')) report(cat.id, `word "${word}" has a double space`);
      if (!WORD_CHARS.test(word)) {
        report(cat.id, `word "${word}" has characters other than letters, spaces, hyphens, apostrophes`);
      }
      if (word.length > MAX_WORD_LENGTH) {
        report(cat.id, `word "${word}" is longer than ${MAX_WORD_LENGTH} characters`);
      }
      const norm = normalizeWord(word);
      if (seen.has(norm)) {
        report(cat.id, `duplicate word "${norm}"`);
        continue;
      }
      seen.add(norm);
      const list = owners.get(norm) ?? [];
      list.push(cat);
      owners.set(norm, list);
    }
    for (const other of cat.excludeWith ?? []) {
      if (!byId.has(other) && !options.allowExternalRefs) report(cat.id, `excludeWith references unknown id "${other}"`);
    }
  }

  for (const [word, cats] of owners) {
    for (let i = 0; i < cats.length; i++) {
      for (let j = i + 1; j < cats.length; j++) {
        const a = cats[i] as PackCategory;
        const b = cats[j] as PackCategory;
        const excluded =
          (a.excludeWith ?? []).includes(b.id) || (b.excludeWith ?? []).includes(a.id);
        if (!excluded) {
          report(a.id, `word "${word}" is also in "${b.id}" (add excludeWith to allow)`);
        }
      }
    }
  }
  return problems;
}
