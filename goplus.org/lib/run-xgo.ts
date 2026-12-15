type PlaygroundResponse = { Events?: { Message: string }[]; Errors?: string; Status?: number };

export async function runRecordedDemo(expected: string) {
  await new Promise<void>(resolve => setTimeout(resolve, 2_000));
  return { failed: false, text: expected };
}

export async function runXGo(source: string, message: { exitCode: string; noOutput: string; failed: string }) {
  try {
    const response = await fetch('https://seplay.xgo.dev/compile', {
      method: 'POST',
      body: new URLSearchParams({ version: '2', body: source, withVet: 'false', goplus: 'true' }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error('Playground request failed');
    const { Events, Errors, Status }: PlaygroundResponse = await response.json();
    const output = Events?.map(event => event.Message).join('').trimEnd();
    const error = Errors || (Status ? `${message.exitCode} ${Status}` : '');
    return { failed: Boolean(error), text: [output, error].filter(Boolean).join('\n') || message.noOutput };
  } catch {
    return { failed: true, text: message.failed };
  }
}
