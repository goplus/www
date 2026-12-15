import { Fragment, memo } from 'react';
import type { highlightRunnableXGo } from '@/lib/runnable-xgo-highlight';

export type SyntaxHighlight = ReturnType<typeof highlightRunnableXGo>;

export const SyntaxTokens = memo(function SyntaxTokens({ tokens }: { tokens: SyntaxHighlight }) {
  return tokens.map(({ content, color }, index) => color
    ? <span key={index} data-syntax={color}>{content}</span>
    : <Fragment key={index}>{content}</Fragment>);
});

export function SourceBlock({ code, label }: { code: string | SyntaxHighlight; label?: string }) {
  return <pre role="group" tabIndex={0} dir="ltr" aria-label={label}><code>{typeof code === 'string' ? code : <SyntaxTokens tokens={code} />}</code></pre>;
}
