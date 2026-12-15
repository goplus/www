import { createCssVariablesTheme, createHighlighterCoreSync, type LanguageRegistration } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import go from 'shiki/langs/go.mjs';
import xgoGrammar from './grammars/xgo/grammar.json';

const theme = createCssVariablesTheme({ fontStyle: false });
const highlighter = createHighlighterCoreSync({
  themes: [theme],
  langs: [go, { ...xgoGrammar, name: 'xgo' } as LanguageRegistration],
  engine: createJavaScriptRegexEngine(),
});

export function highlightRunnableXGo(source: string, initialLanguage: 'xgo' | 'go' = 'xgo') {
  const fileMarkers = /^-- [^\r\n]+\.(go|xgo) --$/gm;
  const files = [];
  let start = 0;
  let language: string = initialLanguage;
  for (const marker of initialLanguage === 'xgo' ? source.matchAll(fileMarkers) : []) {
    if (start < marker.index) files.push({ code: source.slice(start, marker.index), language });
    files.push({ code: marker[0], language: 'text' });
    start = marker.index + marker[0].length;
    language = marker[1];
  }
  files.push({ code: source.slice(start), language });

  return files.flatMap(({ code, language }) => highlighter.codeToTokensBase(code, {
    lang: language,
    theme,
    tokenizeMaxLineLength: 1500,
  }).flatMap((line, index) => [
    ...(index === 0 ? [] : [{ content: '\n', color: undefined }]),
    ...line.map(({ content, color }) => ({ content, color: color?.match(/^var\(--shiki-(token-[a-z-]+)\)$/)?.[1] })),
  ]));
}
