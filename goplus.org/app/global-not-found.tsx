import NotFound from '@/components/not-found';
import { SiteStyleScript } from '@/components/site-style';
import './global.css';

export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <body><SiteStyleScript /><NotFound /></body>
    </html>
  );
}
