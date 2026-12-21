// Runs inside the sandboxed SPX 4.0.3 runner document.
const projectUrl = document.currentScript.dataset.project;
const assetBase = 'https://qn-xbuilder-usercontent.gopluscdn.com/';
const progress = { type: 'spx:progress', engine: 0, loaded: 0, total: 0 };

function reportProgress() {
  parent.postMessage(progress, '*');
}

window.addEventListener('onProgress', ({ detail }) => {
  progress.engine = Math.round(detail.progress * 100);
  reportProgress();
});

window.addEventListener('message', event => {
  if (event.source !== parent) return;
  if (event.data === 'spx:focus') {
    document.getElementById('game-canvas').focus({ preventScroll: true });
  } else if (event.data === 'spx:play') {
    startRound().catch(reportFailure);
  } else if (event.data === 'spx:stop') {
    window.stopGame().catch(reportFailure);
  }
});

function reportFailure() {
  parent.postMessage('spx:failed', '*');
}

async function fetchResource(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('SPX resource unavailable');
  return response;
}

async function loadProjectFiles() {
  const { latestRelease } = await (await fetchResource(projectUrl)).json();
  const lastModified = Date.parse(latestRelease.updatedAt);
  const entries = Object.entries(latestRelease.files);
  progress.total = entries.length;
  reportProgress();
  const files = await Promise.all(entries.map(async ([path, asset]) => {
    const url = asset.replace('kodo://xbuilder-usercontent/', assetBase);
    const content = await (await fetchResource(url)).arrayBuffer();
    progress.loaded++;
    reportProgress();
    return [path, { content, lastModified }];
  }));
  return Object.fromEntries(files);
}

async function startRound() {
  await window.startGame();
  parent.postMessage('spx:playing', '*');
}

function requestEngineFiles() {
  // Fetch in the homepage's HTTP cache partition, then give the sandbox its own blob URLs.
  return new Promise(resolve => {
    function receive(event) {
      if (event.source !== parent || event.data?.type !== 'spx:engine-files') return;
      window.removeEventListener('message', receive);
      resolve(Object.fromEntries(Object.entries(event.data.files).map(([name, blob]) => [name, URL.createObjectURL(blob)])));
    }
    window.addEventListener('message', receive);
    parent.postMessage('spx:load-engine', '*');
  });
}

async function prepareEngine() {
  const assets = await requestEngineFiles();
  try {
    await window.initEngine(assets, { logLevel: 3 });
  } finally {
    Object.values(assets).forEach(url => URL.revokeObjectURL(url));
  }
}

async function playProject() {
  window.onGameError(reportFailure);
  window.onEngineCrash(reportFailure);
  window.onGameExit(() => parent.postMessage('spx:stopped', '*'));
  reportProgress();
  const [, files] = await Promise.all([prepareEngine(), loadProjectFiles()]);
  parent.postMessage('spx:starting', '*');
  await window.initGame(files);
  await startRound();
}

playProject().catch(reportFailure);
