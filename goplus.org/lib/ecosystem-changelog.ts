import snapshot from '../content/release-snapshot.json' with { type: 'json' };
import type { ChangelogEntry } from '@fumadocs/changelog';
import { githubReleases } from '@fumadocs/changelog/github';

export interface EcosystemRepository {
  owner: string;
  repo: string;
  name: string;
  description: Record<'en' | 'zh-CN', string>;
  docsPath?: '/docs' | `/docs/${string}`;
  docsSection?: Record<'en' | 'zh-CN', string>;
}

export const defaultProject = 'goplus/xgo';
export const repositoryKey = ({ owner, repo }: EcosystemRepository) => `${owner}/${repo}`;

export const ecosystemRepositories: readonly EcosystemRepository[] = [
  {
    owner: 'goplus', repo: 'xgo', name: 'XGo',
    description: {
      en: 'XGo extends Go with concise syntax for scripts and lets you use existing Go packages directly.',
      'zh-CN': 'XGo 在 Go 的基础上提供了简洁的脚本语法，可以直接调用现有的 Go 包。',
    },
    docsPath: '/docs',
  },
  {
    owner: 'xgo-dev', repo: 'llgo', name: 'LLGo',
    description: {
      en: 'LLGo uses LLVM to compile Go programs that can call native libraries through the C binary interface.',
      'zh-CN': 'LLGo 是基于 LLVM 的 Go 编译器，让 Go 程序可以通过 C 的二进制接口调用原生库。',
    },
    docsPath: '/docs/llgo',
  },
  {
    owner: 'goplus', repo: 'ixgo', name: 'iXGo',
    description: {
      en: 'iXGo interprets Go and XGo scripts from the command line and can also run them inside a Go application.',
      'zh-CN': 'iXGo 是 Go 和 XGo 的解释器，既可以在命令行运行脚本，也可以嵌入 Go 应用。',
    },
    docsPath: '/docs/ixgo',
  },
  {
    owner: 'goplus', repo: 'spx', name: 'SPX',
    description: {
      en: 'SPX is a Scratch-compatible 2D game engine for scripting sprites and their interactions in XGo.',
      'zh-CN': 'SPX 是兼容 Scratch 的二维游戏引擎，可以用 XGo 编写精灵的动作和交互。',
    },
    docsPath: '/docs/spx',
  },
  {
    owner: 'goplus', repo: 'builder', name: 'XBuilder',
    description: {
      en: 'XBuilder is a browser-based editor for building and playing SPX games with XGo scripts and sprites.',
      'zh-CN': 'XBuilder 是基于 SPX 的网页游戏编辑器，可以在浏览器里编写 XGo 脚本、摆放精灵并试玩游戏。',
    },
    docsPath: '/docs/xbuilder',
  },
  {
    owner: 'goplus', repo: 'mcp', name: 'MCP',
    description: {
      en: 'This XGo framework lets you build and test Model Context Protocol servers that expose tools, resources, and prompts to AI applications.',
      'zh-CN': '这个 XGo 框架用于编写和测试模型上下文协议（MCP）服务器，让 AI 应用可以使用服务器提供的工具、资源和提示词。',
    },
    docsPath: '/docs/mcp',
  },
  {
    owner: 'goplus', repo: 'yap', name: 'YAP',
    description: {
      en: 'YAP is a web framework for Go and XGo that includes tools for testing HTTP routes and querying databases.',
      'zh-CN': 'YAP 是面向 Go 和 XGo 的 Web 框架，提供 HTTP 路由、接口测试和数据库查询工具。',
    },
    docsPath: '/docs/yap',
  },
  {
    owner: 'goplus', repo: 'cobra', name: 'Cobra xcmd',
    description: {
      en: 'Cobra xcmd lets you define command-line applications, subcommands, and flags in XGo classfiles.',
      'zh-CN': 'Cobra xcmd 让你用 XGo 类文件编写命令行应用，定义子命令和命令行选项。',
    },
    docsPath: '/docs/cobra',
  },
  {
    owner: 'goplus', repo: 'vscode-xgo', name: 'VS Code XGo',
    description: {
      en: 'The Go/XGo extension adds code completion and navigation for Go and XGo projects in Visual Studio Code.',
      'zh-CN': '这个扩展为 Visual Studio Code 中的 Go 和 XGo 项目提供代码补全和跳转功能。',
    },
    docsPath: '/docs/toolchain/vscode',
  },
  {
    owner: 'goplus', repo: 'gogen', name: 'gogen',
    description: {
      en: 'gogen generates Go source code and checks the types of expressions as you build them.',
      'zh-CN': 'gogen 用于生成 Go 源码，并在构造表达式时检查类型。',
    },
    docsPath: '/docs/examples/generate-go',
  },
  {
    owner: 'goplus', repo: 'dql', name: 'DQL',
    description: {
      en: 'DQL queries tree-shaped data such as JSON and HTML. Its core is part of the XGo standard library, while this repository maintains tests and TypeScript syntax support.',
      'zh-CN': 'DQL 用于查询 JSON、HTML 等树形数据。核心实现已并入 XGo 标准库，这个仓库继续维护测试用例和 TypeScript 语法支持。',
    },
    docsPath: '/docs/reference/dql',
  },
  {
    owner: 'goplus', repo: 'llpyg', name: 'llpyg',
    description: {
      en: 'llpyg generates Go bindings for Python libraries so you can call those libraries from LLGo programs.',
      'zh-CN': 'llpyg 为 Python 库生成 Go 绑定，让 LLGo 程序能够直接调用这些库。',
    },
    docsPath: '/docs/llgo/language-support/python-support',
    docsSection: { en: 'generate-a-binding', 'zh-CN': '生成绑定' },
  },
  {
    owner: 'goplus', repo: 'xai', name: 'XAI',
    description: {
      en: 'XAI is a Go library for sending prompts and messages to AI models and specifying the tools they can use.',
      'zh-CN': 'XAI 是一个 Go 库，用于向 AI 模型发送提示词和消息，并指定模型可以调用的工具。',
    },
  },
  {
    owner: 'goplus', repo: 'spbase', name: 'SPBase',
    description: {
      en: 'SPBase provides the geometry types SPX games use for movement and collisions, including vectors and rectangles.',
      'zh-CN': 'SPBase 为 SPX 游戏提供向量、矩形等基础几何类型，用于计算移动和碰撞。',
    },
    docsPath: '/docs/spx/guides/geometry',
  },
  {
    owner: 'goplus', repo: 'llcppg', name: 'llcppg',
    description: {
      en: 'llcppg reads C and C++ headers and generates Go bindings for calling native libraries from LLGo.',
      'zh-CN': 'llcppg 读取 C 和 C++ 头文件，生成 Go 绑定，供 LLGo 程序调用原生库。',
    },
    docsPath: '/docs/llgo/bindings-and-examples/ecosystem/llcppg',
  },
  {
    owner: 'goplus', repo: 'xgolsw', name: 'xgolsw',
    description: {
      en: 'xgolsw runs an XGo language server in the browser using WebAssembly, so a web editor can analyze a project in memory.',
      'zh-CN': 'xgolsw 通过 WebAssembly 在浏览器中运行 XGo 语言服务器，让网页编辑器可以在内存中分析项目源码。',
    },
    docsPath: '/docs/toolchain/xgolsw',
  },
  {
    owner: 'goplus', repo: 'xgols', name: 'xgols',
    description: {
      en: 'xgols is a local language server that gives editors code completion, diagnostics, and navigation for Go and XGo.',
      'zh-CN': 'xgols 是本地语言服务器，为编辑器中的 Go 和 XGo 代码提供补全、诊断和跳转功能。',
    },
    docsPath: '/docs/toolchain/xgols',
  },
  {
    owner: 'goplus', repo: 'xgodlv', name: 'xgodlv',
    description: {
      en: 'xgodlv is a debugger for stepping through Go and XGo programs and inspecting their state.',
      'zh-CN': 'xgodlv 是 Go 和 XGo 的调试器，可以逐步执行程序并查看运行状态。',
    },
  },
  {
    owner: 'goplus', repo: 'setup-xgo', name: 'setup-xgo',
    description: {
      en: 'setup-xgo is a GitHub Action that installs the requested versions of Go and XGo for a workflow.',
      'zh-CN': 'setup-xgo 是一个 GitHub Action，用于在工作流中安装指定版本的 Go 和 XGo。',
    },
  },
  {
    owner: 'xgo-dev', repo: 'setup-llgo', name: 'setup-llgo',
    description: {
      en: 'setup-llgo installs LLGo and its Go and LLVM dependencies so GitHub Actions workflows can build and test LLGo programs.',
      'zh-CN': 'setup-llgo 在 GitHub Actions 中安装 LLGo 及所需的 Go 和 LLVM，让工作流可以构建和测试 LLGo 程序。',
    },
    docsPath: '/docs/llgo/bindings-and-examples/ecosystem',
    docsSection: { en: 'run-package-tests-in-github-actions', 'zh-CN': '在-github-actions-中运行包测试' },
  },
  {
    owner: 'xgo-dev', repo: 'llar', name: 'LLAR',
    description: {
      en: 'LLAR is a package manager that resolves dependencies and builds native libraries from source using build formulas.',
      'zh-CN': 'LLAR 是原生库的包管理器，可以解析依赖并按构建配方从源码编译库。',
    },
    docsPath: '/docs/llgo/bindings-and-examples/ecosystem/llarhub',
    docsSection: { en: 'build-a-native-artifact-with-llar', 'zh-CN': '使用-llar-构建原生库' },
  },
  {
    owner: 'xgo-dev', repo: 'plan9asm', name: 'Plan 9 assembler',
    description: {
      en: 'plan9asm parses Go’s Plan 9 assembly syntax and translates it into LLVM intermediate representation (IR).',
      'zh-CN': 'plan9asm 解析 Go 使用的 Plan 9 汇编语法，并将其转换为 LLVM 中间表示（IR）。',
    },
    docsPath: '/docs/llgo/bindings-and-examples/ecosystem/plan9asm',
  },
  {
    owner: 'xgo-dev', repo: 'llvm', name: 'LLVM Go bindings',
    description: {
      en: 'These Go bindings let Go programs use the LLVM libraries installed on the host system.',
      'zh-CN': '这套 Go 绑定让 Go 程序可以调用本机安装的 LLVM 库。',
    },
  },
  {
    owner: 'goplus', repo: 'mod', name: 'goplus/mod',
    description: {
      en: 'goplus/mod provides Go packages for tools that locate, read, and update Go and XGo module metadata.',
      'zh-CN': 'goplus/mod 为工具开发者提供 Go 包，用于查找、读取和更新 Go 与 XGo 的模块元数据。',
    },
    docsPath: '/docs/toolchain/tooling-conventions',
    docsSection: { en: 'module-metadata', 'zh-CN': '模块元数据' },
  },
  {
    owner: 'goplus', repo: 'lib', name: 'goplus/lib',
    description: {
      en: 'goplus/lib provides Go bindings for calling C, C++, and Python libraries from LLGo programs.',
      'zh-CN': 'goplus/lib 提供 Go 绑定，让 LLGo 程序可以调用 C、C++ 和 Python 库。',
    },
    docsPath: '/docs/llgo/bindings-and-examples/ecosystem/lib',
  },
];

export const releasePageSize = 30;
export const featuredProjectCount = 5;

type SnapshotEntry = Omit<ChangelogEntry, 'date'> & { date: string };
const seed: Record<string, SnapshotEntry[]> = snapshot;
export function snapshotPageCount(project: string) {
  return Math.max(1, Math.ceil((seed[project]?.length ?? 0) / releasePageSize));
}

const refreshInterval = 60 * 60_000;
const retryInterval = 60_000;
const refreshWait = 2_000;

const featuredRepositories = ecosystemRepositories.slice(0, featuredProjectCount);
const additionalRepositories = ecosystemRepositories.slice(featuredProjectCount).map((repository) => ({
  repository,
  dates: (seed[repositoryKey(repository)] ?? []).map(({ date }) => Date.parse(date)),
}));

// Use the same snapshot for all projects so browsing a timeline cannot change the ranking.
export function rankedRepositories(now = new Date()) {
  const yearStart = Date.UTC(now.getUTCFullYear(), 0, 1);
  const until = now.getTime();
  const ranked = additionalRepositories.map(({ repository, dates }) => {
    const releases = dates.filter((date) => date >= yearStart && date <= until);
    return { repository, count: releases.length, latest: Math.max(0, ...releases) };
  });

  ranked.sort((a, b) => b.count - a.count || b.latest - a.latest);
  return [...featuredRepositories, ...ranked.map(({ repository }) => repository)];
}

export async function* getStableReleasePages({ owner, repo }: EcosystemRepository) {
  let page: number | undefined = 1;
  do {
    const result = await githubReleases({ owner, repo, token: process.env.GITHUB_TOKEN, page, perPage: 100 });
    yield result.entries.filter((entry) => !entry.prerelease);
    page = result.nextPage;
  } while (page);
}

interface History {
  entries: ChangelogEntry[];
  failed: boolean;
  retryAt: number;
  refresh?: RefreshState;
}

interface RefreshState {
  wait: Promise<void>;
  resolve: () => void;
  timedOut: boolean;
}

const histories = new Map<string, History>();

function newestFirst(a: ChangelogEntry, b: ChangelogEntry) {
  return b.date.getTime() - a.date.getTime();
}

async function refresh(repository: EcosystemRepository, history: History, state: RefreshState) {
  const timer = setTimeout(() => {
    if (history.refresh !== state) return;
    history.failed = true;
    state.timedOut = true;
    history.retryAt = Date.now() + retryInterval;
    state.resolve();
  }, refreshWait);
  const fresh: ChangelogEntry[] = [];
  const merged = new Map(history.entries.map((entry) => [entry.id, entry]));
  try {
    for await (const page of getStableReleasePages(repository)) {
      fresh.push(...page);
      if (history.refresh !== state) return;
      for (const entry of page) merged.set(entry.id, entry);
      history.entries = [...merged.values()].sort(newestFirst);
    }
    if (history.refresh !== state) return;
    history.entries = fresh.sort(newestFirst);
    history.failed = false;
  } catch {
    if (history.refresh !== state) return;
    history.failed = true;
    history.retryAt = Date.now() + retryInterval;
  } finally {
    clearTimeout(timer);
    if (history.refresh === state) {
      history.retryAt = Date.now() + (history.failed ? retryInterval : refreshInterval);
      history.refresh = undefined;
    }
    state.resolve();
  }
}

export async function getProjectReleases(repository: EcosystemRepository) {
  const key = repositoryKey(repository);
  let history = histories.get(key);
  if (!history) {
    const entries = (seed[key] ?? []).map((entry) => ({ ...entry, date: new Date(entry.date) }));
    history = { entries: entries.sort(newestFirst), failed: false, retryAt: 0 };
    histories.set(key, history);
  }
  if (Date.now() >= history.retryAt) {
    let state = history.refresh;
    if (!state || (state.timedOut && Date.now() >= history.retryAt)) {
      const ready = Promise.withResolvers<void>();
      state = {
        wait: ready.promise,
        resolve: ready.resolve,
        timedOut: false,
      };
      history.refresh = state;
      void refresh(repository, history, state);
    }
    await state.wait;
  }
  return { entries: history.entries, failed: history.failed };
}
