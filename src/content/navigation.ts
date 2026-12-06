import { escapeMarkup, safeLink } from './rich-text';

export type NavigationLink = { label: string; href: string };
export type NavigationItem = NavigationLink & { role?: string | null; children?: NavigationLink[] };

const homeSections = new Set(['intro', 'work', 'about', 'contact']);
const indexIcon = '<i aria-hidden="true"><span></span><span></span><span></span><span></span></i>';

function cleanLink(link: NavigationLink): NavigationLink | null {
  const href = safeLink(link.href);
  return href && link.label.trim() ? { href, label: escapeMarkup(link.label.trim()) } : null;
}

function currentLink(href: string, path: string) {
  return href === path && href !== '/';
}

function anchor(link: NavigationLink, path: string, className = '', prefix = '') {
  const classes = className ? ` class="${className}"` : '';
  const current = currentLink(link.href, path) ? ' aria-current="page"' : '';
  return `<a${classes} href="${escapeMarkup(link.href)}"${current}>${prefix}${link.label}</a>`;
}

function homeAnchor(href: string, home: boolean) {
  return home && href.startsWith('/#') ? href.slice(1) : href;
}

function runsHomeSection(role: string | null | undefined, href: string) {
  return !!role && href === `/#${role}`;
}

export type NavigationContext = { aboutPath?: string | null; aboutActive?: boolean; workPath?: string; workActive?: boolean };

export function renderNavigation(items: NavigationItem[], path: string, variant: 'stage' | 'home-menu' | 'home-action' | 'standard',
  { aboutPath, aboutActive, workPath, workActive }: NavigationContext = {}) {
  const home = path === '/' && variant !== 'standard';
  const links = items.flatMap(item => {
    const safe = cleanLink(item);
    return safe ? [{ ...item, ...safe, children: (item.children ?? []).flatMap(child => cleanLink(child) ?? []) }] : [];
  });
  const primary = links.filter(item => item.role !== 'portfolio' && item.role !== 'quote');
  const sectionHref = (item: NavigationItem) => {
    if (item.role === 'about' && aboutPath && ['/#about', '/about'].includes(item.href)) return aboutPath;
    if (item.role === 'work' && workPath && item.href === '/#work') return workPath;
    return item.href;
  };
  if (variant === 'home-action') {
    const item = links.find(item => item.role === 'portfolio');
    if (!item) return '';
    return runsHomeSection(item.role, item.href)
      ? `<button class="index-button home-index" type="button" aria-expanded="false" aria-controls="project-index">${indexIcon}${item.label}</button>`
      : anchor(item, path, 'index-button home-index', indexIcon);
  }
  if (variant === 'home-menu') {
    return `<nav class="home-menu__links" aria-label="Site sections">${primary.map((item, index) => {
      const prefix = `<span aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>`;
      const { role } = item;
      if (role && (homeSections.has(role) || role === 'services') && runsHomeSection(role, item.href)) {
        return `<button type="button" data-destination="${role}">${prefix}${item.label}</button>`;
      }
      return anchor({ ...item, href: homeAnchor(sectionHref(item), home) }, path, '', prefix);
    }).join('')}</nav>`;
  }

  const nav = primary.map(item => {
    const { role, children } = item;
    const sectionActive = (role === 'about' && aboutActive) || (role === 'work' && workActive);
    const href = homeAnchor(sectionHref(item), home);
    if (role === 'services' || children.length) {
      const services = role === 'services';
      const active = sectionActive || children.some(child => currentLink(child.href, path));
      const dropdown = children.length ? `<details><summary aria-label="${services ? 'Show service pages' : `Show submenu for ${item.label}`}"><span aria-hidden="true"></span></summary><div class="services-menu__choices">${children.map(child => anchor({ ...child, href: homeAnchor(child.href, home) }, path)).join('')}</div></details>` : '';
      return `<div class="services-menu${services ? '' : ' navigation-submenu'}">${anchor({ ...item, href }, path, `nav-button services-menu__link${active ? ' is-active' : ''}`)}${dropdown}</div>`;
    }
    if (home && role && homeSections.has(role) && runsHomeSection(role, item.href)) {
      return `<button class="nav-button${role === 'work' ? ' is-active' : ''}" type="button" data-group="${role}">${item.label}</button>`;
    }
    return anchor({ ...item, href }, path, `nav-button${sectionActive || currentLink(href, path) ? ' is-active' : ''}`);
  }).join('');

  const actions = links.filter(item => item.role === 'portfolio' || item.role === 'quote').map(item => {
    if (item.role === 'quote') return anchor(item, path, 'quote-button');
    if ((home || (variant === 'stage' && workActive)) && runsHomeSection(item.role, item.href)) {
      return `<button class="index-button" type="button" aria-expanded="false" aria-controls="project-index">${indexIcon}${item.label}</button>`;
    }
    return anchor(item, path, 'index-button', indexIcon);
  }).join('');
  return `<nav class="stage-nav${variant === 'standard' ? ' standard-navigation' : ''}" aria-label="Study sections"><div class="nav-list">${nav}</div><div class="stage-actions">${actions}</div></nav>`;
}
