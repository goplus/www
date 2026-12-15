import { documentImage, documentImageParams } from '@/lib/docs-image';
export const revalidate = false;
export const dynamicParams = false;
export async function GET(_req: Request, { params }: RouteContext<'/[lang]/og/docs/[...slug]'>) {
  const { slug } = await params;
  return documentImage('zh-CN', slug);
}
export function generateStaticParams() {
  return documentImageParams('zh-CN').map((params) => ({ lang: 'zh-CN' as const, ...params }));
}
