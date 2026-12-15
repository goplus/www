import { Cpu, Gamepad2, PencilRuler, Terminal } from 'lucide-react';
import Link from 'next/link';
import { homeClassfiles } from '@/lib/home-classfiles';
import type { HomeLocale } from '@/lib/home-scenarios';
import { highlightRunnableXGo } from '@/lib/runnable-xgo-highlight';
import { SourceBlock } from './syntax-tokens';

const classfileExamples = homeClassfiles.map(example => ({
  ...example,
  source: highlightRunnableXGo(example.source),
  generated: highlightRunnableXGo(example.generated, 'go'),
}));

const projects = [
  { name: 'LLGo', icon: Cpu, en: 'Compile Go with LLVM and call C or Python libraries.', 'zh-CN': '用 LLVM 编译 Go 程序，调用 C 或 Python 库。' },
  { name: 'SPX', icon: Gamepad2, en: 'Build 2D games with sprites, events, and messages.', 'zh-CN': '用角色、事件和消息编写 2D 游戏。' },
  { name: 'XBuilder', icon: PencilRuler, en: 'Edit and play an SPX game in your browser.', 'zh-CN': '在浏览器里编辑并试玩 SPX 游戏。' },
  { name: 'iXGo', icon: Terminal, en: 'Try Go and XGo expressions in an interactive shell.', 'zh-CN': '在命令行输入 Go 或 XGo 表达式，即可查看结果。' },
];

export function HomeSections({ locale, docs }: { locale: HomeLocale; docs: string }) {
  const zh = locale === 'zh-CN';
  return (
    <>
      <section className="home-inner home-section classfile-section" id="classfiles">
        <header>
          <div>
            <p className="home-section__eyebrow">{zh ? '类文件 · Classfiles' : 'Classfiles'}</p>
            <h2>{zh ? '文件名如何决定代码的用途？' : 'What does the filename do?'}</h2>
          </div>
          <Link href={docs + '/toolchain/classfiles'}>{zh ? '阅读类文件指南' : 'Read the classfile guide'} →</Link>
        </header>
        <p className="classfile-intro">{zh
          ? '在 XGo 项目中，类框架用文件名来识别角色、路由或命令。你写下它要做的事，XGo 生成对应的 Go 类型和入口，框架负责注册并运行它。'
          : 'An XGo class framework uses the filename to recognize a sprite, a route, or a command. You write its behavior. XGo generates the Go type and entry point so the framework can register and run it.'}</p>
        <ol className="classfile-flow" aria-label={zh ? '类文件的工作过程' : 'How a classfile runs'}>
          {(zh
            ? ['匹配文件名或后缀', '找到框架和基类', '生成 Go 类型和入口', '框架注册并调用']
            : ['Match the filename', 'Find the framework and base type', 'Generate the Go type and entry point', 'Register and run']).map(step =>
            <li key={step}>{step}</li>)}
        </ol>
        <div className="classfile-grid">
          {classfileExamples.map(({ framework, href, file, source, generated, ...translations }) => {
            const copy = translations[locale];
            return (
              <article className="classfile-card" key={file}>
                <div className="classfile-card__heading">
                  <Link className="classfile-card__eyebrow" href={docs + href}>{framework} ↗</Link>
                  <h3>{copy.title}</h3>
                </div>
                <dl>
                  <dt>{zh ? '你写的文件' : 'Your file'}</dt>
                  <dd className="classfile-card__source">
                    <code>{file}</code>
                    <SourceBlock label={file} code={source} />
                  </dd>
                  <dt>{zh ? '文件的角色' : 'File role'}</dt>
                  <dd>{copy.role}</dd>
                  <dt>{zh ? '框架做什么' : 'Framework behavior'}</dt>
                  <dd>{copy.wiring}</dd>
                  <dt>{zh ? '运行结果' : 'Result'}</dt>
                  <dd>{copy.result}</dd>
                </dl>
                <details>
                  <summary>{zh ? '查看生成的 Go 代码' : 'View generated Go'}</summary>
                  <SourceBlock label={framework + ' · xgo_autogen.go'} code={generated} />
                </details>
              </article>
            );
          })}
        </div>
      </section>
      <section className="home-inner home-section" id="ecosystem">
        <header>
          <div>
            <p className="home-section__eyebrow">{zh ? '从语言到工具' : 'From language to tools'}</p>
            <h2>{zh ? 'XGo 生态工具' : 'The XGo ecosystem'}</h2>
          </div>
          <Link href={docs + '/ecosystem'}>{zh ? '浏览生态文档' : 'Explore the tools'} →</Link>
        </header>
        <div className="home-grid project-list">
          {projects.map(({ name, icon: Icon, ...copy }) => (
            <Link key={name} href={docs + '/' + name.toLowerCase()}>
              <Icon size={26} strokeWidth={1.5} />
              <h3>{name}</h3>
              <p>{copy[locale]}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
