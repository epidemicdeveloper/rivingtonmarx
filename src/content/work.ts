import { sitePath } from '@/lib/wordpress/paths';

export const workRoot = '/work';

export function workPath(slug: string): string | null {
  return slug.length > 0 && slug.length <= 200 && !slug.includes('/') ? sitePath(`${workRoot}/${slug}`) : null;
}

export function isWorkProject(path: string): boolean {
  const slug = path.slice(workRoot.length + 1);
  return path.startsWith(`${workRoot}/`) && Boolean(slug) && workPath(slug) === path;
}
