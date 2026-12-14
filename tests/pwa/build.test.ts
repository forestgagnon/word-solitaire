import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dist = join(__dirname, '..', '..', 'dist');

describe.skipIf(!existsSync(dist))('PWA build output', () => {
  const manifest = () => JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));

  it('has a manifest with the required fields and relative URLs', () => {
    const m = manifest();
    expect(m.name).toBe('Word Solitaire');
    expect(m.short_name).toBe('Word Solitaire');
    expect(m.description).toBeTruthy();
    expect(m.display).toBe('standalone');
    expect(m.orientation).toBe('any');
    expect(m.categories).toContain('games');
    expect(m.background_color).toBeTruthy();
    expect(m.theme_color).toBeTruthy();
    for (const u of [m.start_url, m.scope]) {
      expect(u).toBe('./');
    }
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
  });

  it('lists icons that exist and use relative paths', () => {
    for (const icon of manifest().icons as { src: string }[]) {
      expect(icon.src.startsWith('/')).toBe(false);
      expect(icon.src).not.toMatch(/^[a-z]+:/);
      expect(existsSync(join(dist, icon.src)), icon.src).toBe(true);
    }
  });

  it('ships iOS and favicon assets', () => {
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    expect(html).toContain('apple-touch-icon');
    expect(existsSync(join(dist, 'icons', 'apple-touch-icon-180.png'))).toBe(true);
    expect(html).toContain('rel="manifest"');
  });

  it('has a service worker that precaches index.html', () => {
    const sw = join(dist, 'sw.js');
    expect(existsSync(sw)).toBe(true);
    expect(readFileSync(sw, 'utf8')).toContain('index.html');
  });
});
