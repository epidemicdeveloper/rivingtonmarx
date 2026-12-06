import { getAboutSlides, getPage } from '@/lib/wordpress/content';
import { getPageMetadata } from '@/lib/wordpress/seo';
import { isWorkProject, workRoot } from '@/content/work';

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get('path') ?? '';
  const headers = { 'Cache-Control': 'no-store' };

  if (path !== '/' && path !== workRoot && !isWorkProject(path)) {
    const slides = await getAboutSlides();
    if (!slides?.some(slide => slide.path === path)) {
      return new Response(null, { status: 404, headers });
    }
  }

  // Presentation navigation reads only the published route, even in draft mode.
  const page = await getPage(path);
  if (!page) return new Response(null, { status: 404, headers });

  const { title, description } = await getPageMetadata(page);
  return Response.json({ title, description }, { headers });
}
