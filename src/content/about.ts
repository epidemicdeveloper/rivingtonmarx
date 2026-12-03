// These paths correspond to the approved About slide order.
export const aboutRoutes = [
  { path: '/about', title: 'About the Rivington Marx Team' },
  { path: '/about/troy-rivington', title: 'Troy Rivington' },
  { path: '/about/chandra-marx', title: 'Chandra Marx' },
  { path: '/about/annie-martin', title: 'Annie Martin' },
  { path: '/about/eric-knuth', title: 'Eric Knuth' },
] as const;

export function aboutSlide(path: string): number | undefined {
  const index = aboutRoutes.findIndex(route => route.path === path);
  return index === -1 ? undefined : index;
}

export function aboutAlias(segments: string[]): string | undefined {
  if (segments[0]?.toLowerCase() !== 'about' || segments.length > 2) return;
  const profile = segments[1]?.replace(/%20/gi, ' ').trim().toLowerCase().replace(/\s+/g, '-');
  const path = '/about' + (profile ? `/${profile}` : '');
  if (path !== `/${segments.join('/')}` && aboutSlide(path) !== undefined) return path;
}
