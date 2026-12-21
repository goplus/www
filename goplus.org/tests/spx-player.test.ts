import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

it('loads the project bytes, reports progress and accepts replay commands only from its parent', async () => {
  const scripts = {
    'Right.spx': 'onClick => { broadcast "go-right" }',
    'Kiko.spx': 'onMsg "go-right", => { setHeading Right; step 20 }',
  };
  const dataUrl = (text: string) => 'data:,' + encodeURIComponent(text);
  const files = Object.fromEntries(Object.entries(scripts).map(([name, code]) => [name, dataUrl(code)]));
  const project = dataUrl(JSON.stringify({ latestRelease: { files, updatedAt: '2026-12-08T00:00:00Z' } }));
  const initGame = vi.fn<(files: Record<string, { content: ArrayBuffer; lastModified: number }>) => void>();
  const initEngine = vi.fn();
  const startGame = vi.fn(async () => {});
  const stopGame = vi.fn(async () => {});
  const request = vi.fn((url: string) => {
    if (!url.startsWith('data:')) throw new Error('Unexpected network request');
    return fetch(url);
  });
  const events = new EventTarget();
  const messages: unknown[] = [];
  function send(data: unknown, source: object = parent) {
    events.dispatchEvent(Object.assign(new Event('message'), { source, data }));
  }
  const parent = { postMessage(message: unknown) {
    messages.push(structuredClone(message));
    if (message === 'spx:load-engine') {
      send({ type: 'spx:engine-files', files: {} }, {});
      send({ type: 'spx:engine-files', files: { 'engine.wasm': new Blob() } });
    }
  } };

  await runInNewContext(readFileSync(new URL('../public/home/spx-player.js', import.meta.url), 'utf8'), {
    document: { currentScript: { dataset: { project } } },
    window: { addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events), onGameError() {}, onGameExit() {}, onEngineCrash() {}, initEngine, initGame, startGame, stopGame },
    parent, URL, fetch: request,
  });

  expect(initEngine.mock.calls[0][0]).toEqual({ 'engine.wasm': expect.stringMatching(/^blob:/) });
  expect(messages).toContainEqual({ type: 'spx:progress', engine: 0, loaded: 2, total: 2 });
  expect(messages.slice(-2)).toEqual(['spx:starting', 'spx:playing']);
  const [loaded] = initGame.mock.calls[0];
  for (const [name, source] of Object.entries(scripts)) {
    expect(new TextDecoder().decode(loaded[name].content)).toBe(source);
    expect(loaded[name].lastModified).toBe(Date.UTC(2026, 11, 8));
  }
  const initialRequests = request.mock.calls.length;
  send('spx:stop', {});
  send('spx:play', {});
  send('spx:stop');
  send('spx:play');
  expect(stopGame).toHaveBeenCalledOnce();
  expect(startGame).toHaveBeenCalledTimes(2);
  expect(initEngine).toHaveBeenCalledOnce();
  expect(initGame).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledTimes(initialRequests);

  startGame.mockRejectedValueOnce(new Error('Game failed to start'));
  send('spx:play');
  await vi.waitFor(() => expect(messages.at(-1)).toBe('spx:failed'));
});
