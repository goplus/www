import { subscribe } from 'node:diagnostics_channel';
import config from '../vercel.json' with { type: 'json' };

const varyRule = config.routes?.find(({ transforms }) => transforms?.some(({ type, op, target, args }) =>
  type === 'response.headers' && op === 'append' && target?.key?.toLowerCase() === 'vary' && args === 'Accept',
));
if (!varyRule?.src) throw new Error('vercel.json must keep the Vary: Accept route');
const pagePath = new RegExp(varyRule.src);

// Next's App Router replaces Vary during rendering. Merge at the HTTP boundary.
subscribe('http.server.request.start', ({ request, response }) => {
  if (!pagePath.test(request.url.split('?', 1)[0])) return;

  const writeHead = response.writeHead;
  response.writeHead = function (...args) {
    const vary = String(this.getHeader('Vary') ?? '').toLowerCase().split(',').map((field) => field.trim());
    if (!vary.includes('accept') && !vary.includes('*')) this.appendHeader('Vary', 'Accept');
    return writeHead.apply(this, args);
  };
});
