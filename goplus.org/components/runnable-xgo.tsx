'use client';

import { Code2, FileCode2, Play, RotateCcw } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { runRecordedDemo, runXGo } from '@/lib/run-xgo';
import { SourceBlock, SyntaxTokens, type SyntaxHighlight } from './syntax-tokens';

const messages = {
  en: {
    summary: 'Try this example', editor: 'XGo source', run: 'Run', running: 'Running…',
    output: 'Program output', expected: 'Expected output', changed: 'Run the edited code to see its output.',
    noOutput: 'Program finished without output.', exitCode: 'Program exited with status',
    failed: 'Could not reach the XGo Playground. Try again or run the example locally.',
    playgroundService: 'Run sends this XGo example to the official XGo Playground.',
    demoOutput: 'Demo output', demoPrompt: 'Run the demo to see the mean.',
    reset: 'Reset example', compare: 'Compare with Go', original: 'This Go version corresponds to the original example.',
  },
  'zh-CN': {
    summary: '在线运行示例', editor: 'XGo 源代码', run: '运行', running: '正在运行…',
    output: '程序输出', expected: '预期输出', changed: '代码已修改。点击「运行」查看结果。',
    noOutput: '程序已结束，未产生输出。', exitCode: '程序退出码',
    failed: '无法连接 XGo Playground。请重试，或在本地运行此示例。',
    playgroundService: '运行时会将这段 XGo 示例发送至官方 XGo Playground。',
    demoOutput: '示例输出', demoPrompt: '点击「运行」查看平均值。',
    reset: '重置示例', compare: '对照 Go 版本', original: '以下 Go 代码对应修改前的示例。',
  },
};

type Workbench = {
  filename: string;
  expected: string;
  go: string;
  active: boolean;
  mode?: 'demo';
};

function useHighlightedSource(source: string, language: 'go' | 'xgo', visible: boolean) {
  const [highlight, setHighlight] = useState<{ source: string; tokens: SyntaxHighlight }>();
  const tokens = highlight?.source === source ? highlight.tokens : undefined;

  useEffect(() => {
    if (!visible || tokens) return;
    let current = true;
    void import('../lib/runnable-xgo-highlight')
      .then(({ highlightRunnableXGo }) => {
        if (current) setHighlight({ source, tokens: highlightRunnableXGo(source, language) });
      })
      .catch(() => { /* Plain source is visible while highlighting is unavailable. */ });
    return () => { current = false; };
  }, [visible, source, language, tokens]);

  return tokens;
}

export function XGoSource({ source, active, label }: { source: string; active: boolean; label: string }) {
  const tokens = useHighlightedSource(source, 'xgo', active);
  return <SourceBlock code={tokens ?? source} label={label} />;
}

export function RunnableXGo({ initialSource, locale, workbench }: {
  initialSource: string;
  locale: keyof typeof messages;
  workbench?: Workbench;
}) {
  const sourceId = useId();
  const message = messages[locale];
  const demo = workbench?.mode === 'demo';
  const [source, setSource] = useState(initialSource);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ source: string; text: string; failed: boolean }>();
  const [running, setRunning] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLPreElement>(null);
  const visible = workbench?.active ?? open;
  const tokens = useHighlightedSource(source, 'xgo', visible);
  const goTokens = useHighlightedSource(workbench?.go ?? '', 'go', workbench?.active ?? false);
  const currentResult = result?.source === source ? result : undefined;
  const canRun = !running && source.trim().length > 0;

  function syncScroll() {
    if (mirror.current && textarea.current) {
      mirror.current.scrollTop = textarea.current.scrollTop;
      mirror.current.scrollLeft = textarea.current.scrollLeft;
    }
  }

  useLayoutEffect(syncScroll, [tokens]);

  async function run() {
    if (!canRun) return;
    setRunning(true);
    const output = demo ? await runRecordedDemo(workbench.expected) : await runXGo(source, message);
    setResult({ source, ...output });
    setRunning(false);
  }

  const editor = demo ? (
    <div className="workbench__source">
      <SourceBlock code={tokens ?? source} label={workbench.filename} />
    </div>
  ) : (
    <div className="runnable-xgo__editor" data-highlighted={tokens ? true : undefined}>
      {tokens && <pre className="runnable-xgo__highlight" ref={mirror} aria-hidden="true" tabIndex={-1}>
        <SyntaxTokens tokens={tokens} />{'\n'}
      </pre>}
      <textarea id={sourceId} ref={textarea} aria-label={message.editor} value={source}
        onChange={event => setSource(event.target.value)} onScroll={syncScroll}
        rows={workbench ? 4 : Math.min(Math.max(initialSource.split('\n').length + 1, 4), 15)}
        spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off" dir="ltr" />
    </div>
  );
  const runButton = (
    <button type="button" className="xgo-run" onClick={run} aria-disabled={!canRun} title={demo ? undefined : message.playgroundService}>
      <Play aria-hidden="true" size={14} /> {running ? message.running : message.run}
    </button>
  );
  const output = running ? message.running : currentResult?.text;

  if (workbench) {
    const preview = !demo && !running && !currentResult && source === initialSource;
    const filename = <><FileCode2 size={16} aria-hidden="true" />{workbench.filename}</>;
    return (
      <div className="runnable-xgo workbench">
        <div className="workbench__bar">
          {demo ? <span className="workbench__filename">{filename}</span> : <label htmlFor={sourceId}>{filename}</label>}
          <span className="workbench__tools">
            {!demo && <button type="button" title={message.reset} aria-label={message.reset} disabled={running || (source === initialSource && !result)}
              onClick={() => { setSource(initialSource); setResult(undefined); textarea.current?.focus(); }}>
              <RotateCcw size={14} aria-hidden="true" />
            </button>}
            {runButton}
          </span>
        </div>
        {editor}
        <div className="workbench__output" role="status" aria-live="polite">
          <span>{demo ? message.demoOutput : preview ? message.expected : message.output}</span>
          <samp data-failed={currentResult?.failed || undefined}>{output ?? (demo ? message.demoPrompt : preview ? workbench.expected : message.changed)}</samp>
        </div>
        <details className="workbench__compare">
          <summary><Code2 size={15} aria-hidden="true" /> {message.compare}</summary>
          {!demo && <p>{message.original}</p>}
          <SourceBlock code={goTokens ?? workbench.go} />
        </details>
      </div>
    );
  }

  return (
    <details className="runnable-xgo not-prose" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{message.summary}</summary>
      <div className="runnable-xgo__panel">
        <label htmlFor={sourceId}>{message.editor}</label>
        {editor}
        <div className="runnable-xgo__actions">{runButton}<p>{message.playgroundService}</p></div>
        <div aria-label={message.output} role="status">
          {output && <pre data-failed={currentResult?.failed || undefined}>{output}</pre>}
        </div>
      </div>
    </details>
  );
}
