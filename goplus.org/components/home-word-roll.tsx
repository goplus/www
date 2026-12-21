'use client';

import { useLayoutEffect, useRef } from 'react';
import { homeSceneMotion } from '@/lib/home-scenarios';

const { springMs, exitDelayMs, enterDelayMs } = homeSceneMotion;

// Unit-mass damped spring used by the Word Roll reference. Sample it once,
// then let the browser animate individual glyphs without a permanent frame loop.
function spring(stiffness: number, damping: number) {
  const decay = damping / 2;
  const frequency = Math.sqrt(stiffness - decay ** 2);
  return Array.from({ length: 41 }, (_, index) => {
    const t = (springMs / 1000) * index / 40;
    return index === 40 ? 1 : 1 - Math.exp(-decay * t) *
      (Math.cos(frequency * t) + decay / frequency * Math.sin(frequency * t));
  });
}

const widthSpring = spring(320, 30);
const glyphSpring = spring(420, 26);
function glyphFrame(offset: number) {
  return { transform: `translateY(${offset * 105}%)`, opacity: Math.max(0, 1 - Math.abs(offset) * 0.9) };
}
const enter = glyphSpring.map(t => glyphFrame(1 - t));
const leave = glyphSpring.map(t => glyphFrame(-t));

export function HomeWordRoll({ words, active }: { words: ReadonlyArray<{ id: string; text: string }>; active: number }) {
  const slot = useRef<HTMLSpanElement>(null);
  const previous = useRef(active);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = active;
    const el = slot.current;
    if (!el || before === active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const oldWord = el.children[before] as HTMLElement;
    const newWord = el.children[active] as HTMLElement;
    const from = oldWord.offsetWidth;
    const to = newWord.offsetWidth;
    const effects = [
      el.animate(widthSpring.map(t => ({ width: (from + (to - from) * t) + 'px' })), springMs),
      oldWord.animate([{ visibility: 'visible' }, { visibility: 'visible' }], springMs + exitDelayMs(oldWord.children.length - 1)),
    ];
    for (const [index, glyph] of Array.from(oldWord.children).entries()) {
      effects.push(glyph.animate(leave, { duration: springMs, delay: exitDelayMs(index), fill: 'forwards' }));
    }
    for (const [index, glyph] of Array.from(newWord.children).entries()) {
      effects.push(glyph.animate(enter, { duration: springMs, delay: enterDelayMs(index), fill: 'backwards' }));
    }
    return () => effects.forEach(effect => effect.cancel());
  }, [active]);

  return (
    <span ref={slot} className="home-roll" aria-hidden="true">
      {words.map(({ id, text }, index) => (
        <span className="home-roll__word" data-scene={id} data-current={index === active || undefined} key={id}>
          {Array.from(text).map((glyph, i) => <span key={i}>{glyph}</span>)}
        </span>
      ))}
    </span>
  );
}
