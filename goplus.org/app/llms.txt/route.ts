import { docsLlms } from '@/lib/source';

export const revalidate = false;

export async function GET() {
  const index = (await docsLlms.serve('/llms.txt'))!;
  return new Response(await index.text() + '\n## Release notes\n\n- [Ecosystem release notes](/changelog.md)\n- [生态版本发布](/zh-CN/changelog.md)\n', { headers: index.headers });
}
