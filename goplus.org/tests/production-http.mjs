import assert from 'node:assert/strict';
import { test } from 'node:test';

const originInput = process.argv[2];
if (!originInput) throw new Error('Usage: node tests/production-http.mjs <origin>');
const origin = new URL(originInput.includes('://') ? originInput : `https://${originInput}`);
const pages = ['/docs/getting-started/hello-world', '/blog/goodbye-printf', '/changelog'];

test('legacy download redirects permanently to installation', async () => {
  const response = await fetch(new URL('/download?from=legacy', origin), {
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000),
  });
  assert.equal(response.status, 308);
  const location = new URL(response.headers.get('location'), origin);
  assert.equal(location.pathname, '/docs/getting-started/installation');
  assert.equal(location.search, '?from=legacy');
});

test('social images use one English asset and a separate Chinese asset', async () => {
  const path = '/og/docs/tutorials/language-tour/image.png';
  const images = [];
  for (const prefix of ['', '/en', '/zh-CN']) {
    const response = await fetch(new URL(prefix + path, origin), { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 200, prefix + path);
    assert.match(response.headers.get('content-type'), /^image\/png/);
    images.push(await response.bytes());
  }
  assert.deepEqual(images[0], images[1]);
  assert.notDeepEqual(images[0], images[2]);
  for (const invalid of ['/fr' + path, '/zh-CN' + path.replace('image.png', 'bad.png')]) {
    const response = await fetch(new URL(invalid, origin), { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 404, invalid);
  }
});

for (const prefix of ['', '/en', '/zh-CN']) {
  for (const page of pages) {
    const path = prefix + page;
    test(`HTML, negotiated Markdown, and explicit Markdown at ${path}`, async () => {
      for (const [url, accept, type] of [
        [path, 'text/html', 'text/html'],
        [path, 'text/markdown', 'text/markdown'],
        [path + '.md', 'text/html', 'text/markdown'],
      ]) {
        const response = await fetch(new URL(url, origin), {
          headers: { Accept: accept },
          redirect: 'manual',
          signal: AbortSignal.timeout(30_000),
        });
        assert.equal(response.status, 200, url);
        assert.equal(response.headers.get('content-type')?.split(';')[0], type, url);
        const vary = response.headers.get('vary')?.toLowerCase().split(',').map((field) => field.trim()) ?? [];
        assert.ok(vary.includes('accept'), `${url} (${accept}) returned Vary: ${vary.join(', ')}`);
        if (type === 'text/html') {
          for (const field of ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch']) {
            assert.ok(vary.includes(field), `${url} lost Vary: ${field}`);
          }
        }
        const body = await response.text();
        assert.match(body, type === 'text/html' ? /<!doctype html>/i : /^# /, url);
      }
    });
  }
}
