'use client';

import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from 'fumadocs-ui/components/ui/popover';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useCallback, useState } from 'react';
import { cn } from '@/lib/cn';

const preference = 'xgo-site-style';
const styles = ['sans', 'serif'] as const;
type SiteStyle = (typeof styles)[number];

export function SiteStyleScript() {
  // Restore the saved typeface before the browser paints the static page.
  const restore = "try { if (localStorage.getItem('" + preference + "') === 'serif') document.documentElement.dataset.siteStyle = 'serif' } catch {}";
  return <script dangerouslySetInnerHTML={{ __html: restore }} />;
}

export function SiteStyleSelect({ chinese }: { chinese: boolean }) {
  const [selected, setSelected] = useState<SiteStyle | null>(null);
  const label = chinese ? '网站样式' : 'Site style';
  const names = chinese
    ? { sans: '样式 1 · 无衬线', serif: '样式 2 · 思源宋体' }
    : { sans: 'Style 1 · Sans serif', serif: 'Style 2 · Source Han Serif' };
  const currentName = names[selected ?? 'sans'];
  const restoreSelection = useCallback((button: HTMLButtonElement | null) => {
    if (button) setSelected(document.documentElement.dataset.siteStyle === 'serif' ? 'serif' : 'sans');
  }, []);

  function choose(style: SiteStyle) {
    document.documentElement.setAttribute('data-site-style', style);
    setSelected(style);
    try {
      localStorage.setItem(preference, style);
    } catch { /* The selected style still applies to this page. */ }
  }

  return (
    <div className="footer-style">
      <span>{label}</span>
      <Popover>
        <PopoverTrigger
          ref={restoreSelection}
          disabled={selected === null}
          aria-label={label + ' ' + currentName}
          className={buttonVariants({ variant: 'outline', className: 'min-h-9 gap-2 text-fd-foreground' })}
        >
          <span>{currentName}</span>
          <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-fd-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={label} className="flex w-max flex-col gap-0.5 p-1 min-w-(--anchor-width) bg-fd-popover">
          {styles.map(style => (
            <PopoverClose key={style} aria-pressed={selected === style} onClick={() => choose(style)}
              className={cn(buttonVariants({ variant: 'ghost' }), 'min-h-9 justify-between gap-3 text-start aria-pressed:bg-fd-accent aria-pressed:text-fd-accent-foreground')}>
              {names[style]}
              <Check aria-hidden="true" className={selected === style ? 'size-4' : 'invisible size-4'} />
            </PopoverClose>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}
