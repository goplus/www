import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { blogRoute, changelogRoute, docsRoute, homePaths } from '@/lib/shared';
import { upstreamUrl } from '@/lib/upstream';
import { SiteStyleSelect } from './site-style';
import { XGoLogo } from './xgo-logo';

export function SiteFooter({ locale }: { locale: keyof typeof homePaths }) {
  const chinese = locale === 'zh-CN';
  const home = homePaths[locale];
  const prefix = chinese ? home : '';
  const docs = prefix + docsRoute;
  const groups = [
    {
      title: chinese ? '开始使用' : 'Get started',
      links: [
        [chinese ? '文档' : 'Documentation', docs],
        [chinese ? '博客' : 'Blog', prefix + blogRoute],
        [chinese ? '在线试用' : 'Playground', 'https://play.xgo.dev/'],
        [chinese ? '版本日志' : 'Release notes', prefix + changelogRoute],
      ],
    },
    {
      title: chinese ? '应用场景' : 'Build with XGo',
      links: [
        [chinese ? '工程项目' : 'Engineering', docs + '/applications/engineering'],
        [chinese ? '数据科学' : 'Data science', docs + '/applications/data-science'],
        [chinese ? 'STEM 与游戏' : 'STEM & games', docs + '/applications/stem-education'],
        [chinese ? '类文件' : 'Classfiles', docs + '/toolchain/classfiles'],
      ],
    },
    {
      title: chinese ? '生态项目' : 'Ecosystem',
      links: ['LLGo', 'SPX', 'XBuilder', 'iXGo'].map(name => [name, docs + '/' + name.toLowerCase()]),
    },
  ];

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__directory">
          <div className="site-footer__intro">
            <p>{chinese ? '让每个人都能成为世界的创造者。' : 'Enable everyone to become a builder of the world.'}</p>
            <div className="site-footer__community">
              <a href={upstreamUrl} target="_blank" rel="noreferrer noopener">
                GitHub <ArrowUpRight aria-hidden="true" />
              </a>
              <a href="https://discord.gg/mYjWCJDcAr" target="_blank" rel="noreferrer noopener">
                Discord <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
          </div>
          {groups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              <ul>
                {links.map(([label, href]) => (
                  <li key={href}>
                    {href.startsWith('https://')
                      ? <a href={href} target="_blank" rel="noreferrer noopener">{label}</a>
                      : <Link href={href}>{label}</Link>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <Link className="site-footer__wordmark" href={home} aria-label={chinese ? 'XGo 首页' : 'XGo home'}>
          <XGoLogo viewBox="5.7 7.9 52.2 16.2" width={522} height={162} />
        </Link>
        <div className="site-footer__bottom">
          <small>{chinese ? '© XGo 贡献者' : '© XGo contributors'}</small>
          <SiteStyleSelect chinese={chinese} />
        </div>
      </div>
    </footer>
  );
}
