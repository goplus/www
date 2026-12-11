import { afterEach, expect, it, vi } from 'vitest';
import { runRecordedDemo, runXGo } from '@/lib/run-xgo';

const messages = { exitCode: 'Exit code', noOutput: 'No output', failed: 'Service unavailable' };
const source = 'println "A&B + C"';
afterEach(() => vi.unstubAllGlobals());

it('reveals the recorded result after two seconds without contacting the Playground', async () => {
  vi.useFakeTimers();
  try {
    const request = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', request);
    const showResult = vi.fn();
    const run = runRecordedDemo('2.800000').then(showResult);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(showResult).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(showResult).toHaveBeenCalledWith({ failed: false, text: '2.800000' });
    await run;
    expect(request).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it.each([
  ['stdout', { Events: [{ Message: 'A&B' }, { Message: ' + C\n' }], Status: 0 }, false, 'A&B + C'],
  ['empty output', {}, false, 'No output'],
  ['exit status', { Events: [{ Message: 'started\n' }], Status: 2 }, true, 'started\nExit code 2'],
  ['compiler error', { Errors: 'line 2: expected a name', Status: 1 }, true, 'line 2: expected a name'],
] as const)('runs the submitted source and reports %s', async (_, response, failed, text) => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(response));
  vi.stubGlobal('fetch', request);
  expect(await runXGo(source, messages)).toEqual({ failed, text });
  const [url, options] = request.mock.calls[0];
  expect([url, options?.method]).toEqual(['https://seplay.xgo.dev/compile', 'POST']);
  expect(Object.fromEntries(options?.body as URLSearchParams)).toEqual({
    version: '2', body: source, withVet: 'false', goplus: 'true',
  });
});

it('shows the localized failure when the Playground is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
  expect(await runXGo(source, messages)).toEqual({ failed: true, text: messages.failed });
});
