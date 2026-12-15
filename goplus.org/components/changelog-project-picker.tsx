'use client';

import { useMediaQuery } from 'fumadocs-core/utils/use-media-query';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from 'fumadocs-ui/components/ui/collapsible';
import { Popover, PopoverContent, PopoverTrigger } from 'fumadocs-ui/components/ui/popover';
import { Check, ChevronDown, ChevronsUpDown } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { cn } from '@/lib/cn';

interface DirectoryProps {
  projects: readonly { name: string; href: string; current: boolean }[];
  chinese: boolean;
  featuredProjectCount: number;
}

const rowClass = cn(buttonVariants({ variant: 'ghost' }), 'flex min-h-11 w-full justify-between px-3 md:min-h-8 md:py-1');

function ProjectLinks({ projects, chinese, featuredProjectCount, onNavigate }: DirectoryProps & { onNavigate?: () => void }) {
  const links = projects.map(({ name, href, current }) => (
    <Link
      key={href}
      href={href}
      prefetch={false}
      onNavigate={onNavigate}
      aria-current={current ? 'page' : undefined}
      className={cn(rowClass, current ? 'bg-fd-accent text-fd-accent-foreground' : 'font-normal')}
    >
      {name}
      {current && <Check aria-hidden className="size-3.5 shrink-0" />}
    </Link>
  ));

  return <>
    {links.slice(0, featuredProjectCount)}
    {links.length > featuredProjectCount && (
      <Collapsible className="mt-1 border-t pt-1">
        <CollapsibleTrigger className={cn(rowClass, 'group gap-2 text-start text-fd-muted-foreground')}>
          <span className="group-aria-expanded:hidden">{chinese ? '查看更多' : 'Show more projects'}</span>
          <span className="hidden group-aria-expanded:inline">{chinese ? '收起项目' : 'Show fewer projects'}</span>
          <ChevronDown aria-hidden className="size-3.5 shrink-0 group-aria-expanded:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="motion-reduce:transition-none">{links.slice(featuredProjectCount)}</CollapsibleContent>
      </Collapsible>
    )}
  </>;
}

function MobilePicker(props: DirectoryProps) {
  const { projects, chinese } = props;
  const [open, setOpen] = useState(false);
  const selected = projects.find((project) => project.current);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(buttonVariants({ variant: 'secondary' }), 'min-h-11 w-full justify-start gap-3 px-3 md:hidden noscript:hidden')}>
        <span className="text-fd-muted-foreground">{chinese ? '项目' : 'Project'}</span>
        {selected?.name}
        <ChevronsUpDown aria-hidden className="ms-auto size-4 text-fd-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={chinese ? '选择项目' : 'Choose a project'}
        className="fd-scroll-container max-h-[min(24rem,var(--available-height))] min-w-0 overscroll-contain bg-fd-popover p-1">
        <ProjectLinks {...props} onNavigate={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

export function ProjectDirectory(props: DirectoryProps) {
  const { projects, chinese } = props;
  const desktop = useMediaQuery('(min-width: 48rem)');
  const label = chinese ? '项目目录' : 'Projects';

  return (
    <nav aria-label={label} className="min-w-0 md:sticky md:top-20 md:max-h-[calc(100dvh-6rem)] md:overflow-y-auto md:border-e md:pe-4">
      {desktop !== true && <MobilePicker {...props} />}
      <div className="hidden md:block noscript:hidden">
        <h2 className="mb-2 px-3 text-sm font-semibold">{label}</h2>
        <ProjectLinks {...props} />
      </div>
      <noscript>
        <details>
          <summary className="cursor-pointer text-sm font-medium">{label}</summary>
          {projects.map(({ href, name, current }) => (
            <a key={href} href={href} aria-current={current ? 'page' : undefined} className="block py-1 text-sm">{name}</a>
          ))}
        </details>
      </noscript>
    </nav>
  );
}
