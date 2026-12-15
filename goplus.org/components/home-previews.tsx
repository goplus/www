'use client';

import { FileCode2, Play, Square } from 'lucide-react';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { gameProject, type HomeLocale } from '@/lib/home-scenarios';
import { XGoSource } from './runnable-xgo';

const kikoSource = `onStart => {
	say "Help me find the carrot", 2
}

onKey KeyLeft, => {
	broadcast "go-left"
}

onMsg "go-left", => {
	setHeading Left
	step 20
}`;

const copy = {
  en: {
    play: 'Play game', stop: 'Stop game', stopping: 'Stopping…', title: 'Kiko’s carrot hunt',
    connecting: 'Connecting to XBuilder…', loading: 'Loading game…', starting: 'Starting game…',
    download: 'Downloading SPX engine', engine: 'Initializing SPX engine', files: 'Project files',
    failed: 'Could not load the game. Try again.',
    excerpt: '// Left arrow example.\n// All four arrows are clickable in the game.',
  },
  'zh-CN': {
    play: '开始游戏', stop: '停止游戏', stopping: '正在停止…', title: 'Kiko 找萝卜',
    connecting: '正在连接 XBuilder…', loading: '正在加载游戏…', starting: '正在启动游戏…',
    download: '正在下载 SPX 引擎', engine: '正在初始化 SPX 引擎', files: '项目文件',
    failed: '游戏加载失败，请重试。',
    excerpt: '// 这里只演示向左移动。\n// 游戏中的上下左右四个箭头都可以点击。',
  },
};

const runnerBase = 'https://x.qiniu.com/spx_4.0.3/';
const engineFiles = ['engine.wasm', 'ispx.wasm', 'engine.zip'] as const;
type LoadProgress = { engine: number; loaded: number; total: number };
type PlayerMessage = ({ type: 'spx:progress' } & LoadProgress) | 'spx:load-engine' | 'spx:starting' | 'spx:playing' | 'spx:failed' | 'spx:stopped';

async function fetchRunnerDocument(signal: AbortSignal) {
  const response = await fetch(runnerBase + 'runner.html', { signal, cache: 'force-cache' });
  if (!response.ok) throw new Error('SPX runner unavailable');
  const html = await response.text();
  // The runner loads its scripts from its own origin and the adapter from the homepage.
  const adapter = new URL('/home/spx-player.js', window.location.origin);
  const project = `https://xbuilder-api.qiniu.com/projects/${gameProject}`;
  return html
    .replace('<head>', `<head><base href="${runnerBase}">`)
    .replace('</body>', `<script src="${adapter}" data-project="${project}"></script></body>`);
}

async function sendEngineFiles(target: Window, signal: AbortSignal) {
  const cache = await window.caches?.open('xgo-home-spx').catch(() => undefined);
  const entries = await Promise.all(engineFiles.map(async name => {
    const url = runnerBase + name;
    const cached = await cache?.match(url);
    if (cached) return [name, await cached.blob()] as const;
    const response = await fetch(url, { cache: 'force-cache', signal });
    if (!response.ok) throw new Error(`Could not load ${name}`);
    const blob = await response.blob();
    // A full or unavailable browser cache should not prevent this round from starting.
    await cache?.put(url, new Response(blob)).catch(() => {});
    return [name, blob] as const;
  }));
  target.postMessage({ type: 'spx:engine-files', files: Object.fromEntries(entries) }, '*');
}

function LoadMeter({ label, percent }: { label: string; percent?: number }) {
  return <label className="game-workbench__meter">
    {label}<span aria-hidden="true">{percent === undefined ? '' : `${percent}%`}</span>
    <progress max={100} value={percent} />
  </label>;
}

export function GameWorkbench({ locale, selected, onStart, ref }: {
  locale: HomeLocale;
  selected: boolean;
  onStart: () => void;
  ref: Ref<{ stop: () => void }>;
}) {
  const [state, setState] = useState<'idle' | 'loading' | 'starting' | 'playing' | 'stopping' | 'failed'>('idle');
  const [runnerDocument, setRunnerDocument] = useState('');
  const [progress, setProgress] = useState<LoadProgress | 'starting'>();
  const frame = useRef<HTMLIFrameElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const loading = state === 'loading' || state === 'starting';
  const active = loading || state === 'playing';
  const labels = copy[locale];
  const phaseLabel = progress === 'starting' ? labels.starting : progress ? labels.loading : labels.connecting;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    function fail() {
      if (signal.aborted) return;
      setRunnerDocument('');
      setState('failed');
    }
    function handleMessage(event: MessageEvent<PlayerMessage>) {
      const target = frame.current?.contentWindow;
      if (!target || event.source !== target) return;
      if (event.data === 'spx:load-engine' && state === 'loading') {
        void sendEngineFiles(target, signal).catch(fail);
      } else if (typeof event.data === 'object' && event.data?.type === 'spx:progress') {
        setProgress(event.data);
      } else if (event.data === 'spx:starting') {
        setProgress('starting');
      } else if (event.data === 'spx:playing') {
        setState(current => current === 'stopping' ? current : 'playing');
        if (document.activeElement === toggle.current || document.activeElement === frame.current) {
          frame.current?.focus({ preventScroll: true });
          target.postMessage('spx:focus', '*');
        }
      } else if (event.data === 'spx:failed') {
        fail();
      } else if (event.data === 'spx:stopped') {
        setState('idle');
      }
    }

    window.addEventListener('message', handleMessage, { signal });
    if (state === 'loading') {
      void fetchRunnerDocument(signal).then(setRunnerDocument).catch(fail);
    } else if (state === 'stopping') {
      frame.current?.contentWindow?.postMessage('spx:stop', '*');
    }
    return () => controller.abort();
  }, [state]);

  function stopGame() {
    if (state === 'loading') {
      setRunnerDocument('');
      setState('idle');
    } else if (active) {
      setState('stopping');
    }
  }

  useImperativeHandle(ref, () => ({ stop: stopGame }));

  function toggleGame() {
    if (active) {
      stopGame();
    } else {
      onStart();
      if (runnerDocument) {
        setProgress('starting');
        setState('starting');
        frame.current?.contentWindow?.postMessage('spx:play', '*');
      } else {
        setProgress(undefined);
        setState('loading');
      }
    }
  }

  return (
    <div className="runnable-xgo workbench game-workbench">
      <div className="workbench__bar">
        <span className="workbench__filename"><FileCode2 size={16} aria-hidden="true" />Kiko.spx</span>
        <button ref={toggle} className="xgo-run game-workbench__toggle" type="button" onClick={toggleGame} disabled={state === 'stopping'}>
          {active ? <Square size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {state === 'stopping' ? labels.stopping : active ? labels.stop : labels.play}
        </button>
      </div>
      <div className="game-workbench__stage" hidden={!active}>
        {runnerDocument && <iframe ref={frame} className="game-workbench__frame" srcDoc={runnerDocument}
          title={labels.title} sandbox="allow-scripts" allow="autoplay; focus-without-user-activation *" />}
        {loading && <div className="game-workbench__status">
          <div>
            <p role="status">{phaseLabel}</p>
            {progress && progress !== 'starting' ? <>
              <LoadMeter label={progress.engine ? labels.engine : labels.download} percent={progress.engine || undefined} />
              <LoadMeter label={labels.files} percent={progress.total ? Math.round(progress.loaded * 100 / progress.total) : undefined} />
            </> : <progress aria-label={phaseLabel} />}
          </div>
        </div>}
      </div>
      {!active && (
        <div className="workbench__source">
          <XGoSource source={`${labels.excerpt}\n${kikoSource}`} active={selected} label="Kiko.spx" />
          {state === 'failed' && <p role="status">{labels.failed}</p>}
        </div>
      )}
    </div>
  );
}
