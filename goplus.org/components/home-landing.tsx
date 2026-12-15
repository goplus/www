'use client';

import { ArrowDownToLine, ArrowRight, Pause, Play } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { gameProject, homeSceneMotion, homeScenarios, type HomeLocale } from '@/lib/home-scenarios';
import { GameWorkbench } from './home-previews';
import { HomeWordRoll } from './home-word-roll';
import { RunnableXGo } from './runnable-xgo';

export function HomeLanding({ locale, docs }: { locale: HomeLocale; docs: string }) {
  const zh = locale === 'zh-CN';
  const [active, setActive] = useState(0);
  const [cycling, setCycling] = useState(true);
  const hero = useRef<HTMLElement>(null);
  const game = useRef<{ stop: () => void }>(null);
  const words = homeScenarios.map(scene => ({ id: scene.id, text: zh ? scene['zh-CN'].word : scene.en.tab }));
  const lead = zh ? '用 XGo' : 'XGo for';
  const cycleLabel = cycling
    ? (zh ? '暂停自动切换' : 'Pause rotation')
    : (zh ? '继续自动切换' : 'Resume rotation');

  const selectScene = useCallback((index: number) => {
    if (homeScenarios[index].id !== 'game') game.current?.stop();
    setActive(index);
  }, []);

  useEffect(() => {
    if (!cycling) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const timer = setInterval(() => {
      const section = hero.current;
      if (document.hidden || motion.matches || !section) return;
      const bounds = section.getBoundingClientRect();
      if (bounds.bottom > 0 && bounds.top < innerHeight) {
        selectScene((active + 1) % homeScenarios.length);
      }
    }, homeSceneMotion.intervalMs);
    return () => clearInterval(timer);
  }, [active, cycling, selectScene]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const tabs = event.currentTarget.parentElement!.querySelectorAll('button');
    const next: Record<string, number> = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
      Home: 0, End: tabs.length - 1,
    };
    if (!(event.key in next)) return;
    event.preventDefault();
    tabs[next[event.key]].focus();
    selectScene(next[event.key]);
  }

  return (
    <section className="home-hero home-inner" ref={hero} data-scene={homeScenarios[active].id} aria-labelledby="home-title"
      onFocusCapture={event => { if (!event.target.closest('.hero-cycle')) setCycling(false); }}>
      <div className="hero-intro">
        <p className="home-equation"><code>XGo := C * Go * Python * JavaScript + Scratch</code></p>
        <h1 id="home-title" aria-label={lead + ' ' + words[active].text}>
          {lead}<br /><HomeWordRoll words={words} active={active} />
        </h1>
        <p className="hero-lede">{homeScenarios[active][locale].lede}</p>
        <div className="hero-actions">
          <Link className="home-install" href={docs + '/getting-started/installation'}><ArrowDownToLine size={17} />{zh ? '安装 XGo' : 'Install XGo'}</Link>
          <Link className="home-docs" href={docs}>{zh ? '阅读文档' : 'Read the docs'} <ArrowRight size={16} /></Link>
          <a href="https://play.xgo.dev/">{zh ? '在线试用' : 'Playground'} ↗</a>
        </div>
      </div>
      <div className="hero-demo">
        <div className="hero-switch">
          <div role="tablist" aria-label={zh ? '示例场景' : 'Examples'}>
            {homeScenarios.map((item, index) => (
              <button key={item.id} id={'tab-' + item.id} role="tab" aria-selected={active === index}
                aria-controls={'panel-' + item.id} tabIndex={active === index ? 0 : -1}
                onKeyDown={event => navigate(event, index)} onClick={() => { setCycling(false); selectScene(index); }}>
                {item[locale].tab}
              </button>
            ))}
          </div>
          <button className="hero-cycle" aria-label={cycleLabel} title={cycleLabel} onClick={() => setCycling(!cycling)}>
            {cycling ? <Pause size={15} /> : <Play size={15} />}
          </button>
        </div>
        {homeScenarios.map((item, index) => (
          <div className="hero-panel" key={item.id} role="tabpanel" inert={index !== active} id={'panel-' + item.id} aria-labelledby={'tab-' + item.id}
            onPointerDownCapture={() => setCycling(false)}>
            <figure className="hero-plate">
              {index === active && (
                <Image src={'/home/' + item.id + '.webp'} alt="" width={1280} height={372}
                  loading="eager" fetchPriority={index === 0 ? 'high' : 'auto'} unoptimized />
              )}
              <figcaption>{item[locale].caption}</figcaption>
            </figure>
            {item.id === 'game'
              ? <GameWorkbench ref={game} locale={locale} selected={index === active} onStart={() => setCycling(false)} />
              : <RunnableXGo initialSource={item.source} locale={locale} workbench={{ ...item, active: index === active }} />}
            <div className="lab-caption">
              <p>{item[locale].hint}</p>
              <Link href={docs + item.href}>{item[locale].link} →</Link>
              {item.id === 'game' && <a href={'https://x.qiniu.com/project/' + gameProject}>{zh ? '查看游戏源码' : 'View game source'} ↗</a>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
