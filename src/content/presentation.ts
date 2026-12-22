import seed from '../../wordpress/content-seed.json';
import portfolioSeed from '../../wordpress/portfolio-seed.json';
import templates from './templates.json';
import { escapeMarkup, googleMapEmbedUrl, richText, safeLink } from './rich-text';
import { renderNavigation, type NavigationContext, type NavigationItem } from './navigation';
import { workPath } from './work';

type Field = { key: string; value: string; alt?: string | null; width?: number | null; height?: number | null };
type PortfolioProject = { slug: string; templateSlug?: string | null; fields: Field[] };
type Slot = { $field: string; alt?: boolean };
type Template = { html: string; homeData?: typeof templates.index.homeData };
type ProjectImage = [src: string, alt: string, width?: number, height?: number];
type ProjectPresentation = {
  work: { image: string; alt: string; [key: string]: unknown };
  story: { gallery: ProjectImage[]; [key: string]: unknown };
  preview: { src: string; alt: string; position?: string } | null;
};

function isSlot(value: object): value is Slot {
  return '$field' in value && typeof value.$field === 'string';
}

function createResolver(fieldDefinitions: typeof seed.pages[number]['fields'], fields: Field[]) {
  const definitions = new Map(fieldDefinitions.map(field => [field.key, field]));
  const values = new Map(fields.map(field => [field.key, field]));
  function resolveSlot(key: string, alt = false): string {
    const definition = definitions.get(key);
    if (!definition) return '';
    const value = values.get(key) ?? definition;
    if (alt) return escapeMarkup(value.alt ?? '');
    switch (definition.type) {
      case 'image': return escapeMarkup(safeLink(value.value, true));
      case 'url': return escapeMarkup(safeLink(value.value));
      case 'google_map_embed': return escapeMarkup(googleMapEmbedUrl(value.value));
      case 'inline': return richText(value.value, true);
      case 'wysiwyg': return richText(value.value);
      default: return escapeMarkup(value.value);
    }
  }

  function resolveData(value: unknown): unknown {
    if (!value || typeof value !== 'object') return value;
    if (isSlot(value)) return resolveSlot(value.$field, value.alt);
    if (Array.isArray(value)) return value.map(resolveData);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveData(item)]));
  }

  return { resolveSlot, resolveData };
}

const projectTemplates = new Map(portfolioSeed.projects.map(project => [project.slug, project]));

function projectImage(field: Field | undefined, includeDimensions = true): ProjectImage | null {
  const src = field && safeLink(field.value, true);
  if (!field || !src) return null;
  const media: ProjectImage = [escapeMarkup(src), escapeMarkup(field.alt ?? '')];
  if (includeDimensions && field.width && Number.isSafeInteger(field.width) && field.width > 0 &&
      field.height && Number.isSafeInteger(field.height) && field.height > 0) {
    media.push(field.width, field.height);
  }
  return media;
}

function savedProjectGallery(fields: Field[], includeDimensions: boolean): ProjectImage[] | undefined {
  if (!fields.some(field => field.key === 'portfolio_gallery' && field.value === '1')) return;
  return fields.filter(field => /^portfolio_gallery_\d+$/.test(field.key))
    .map(field => projectImage(field, includeDimensions))
    .filter(media => media !== null);
}

function genericProject(fields: Field[]): ProjectPresentation | null {
  const values = new Map(fields.map(field => [field.key, field]));
  const text = (key: string) => escapeMarkup(values.get(key)?.value.trim() ?? '');
  const image = (key: string) => projectImage(values.get(key));
  const gallery = savedProjectGallery(fields, true) ??
    Array.from({ length: 8 }, (_, index) => image(`gallery_${index + 1}`))
      .filter((media): media is ProjectImage => media !== null);
  const hero = image('hero') ?? gallery[0];
  if (!hero) return null;
  const preview = image('preview_image') ?? hero;
  const title = text('heading');
  const summary = text('summary');
  const location = text('location');
  const focus = text('focus');
  const body = richText(values.get('body')?.value ?? '') || (summary && `<p>${summary}</p>`);
  return {
    work: {
      title, short: text('short') || title, description: summary, image: hero[0], alt: hero[1],
      meta: [['Location', location], ['Focus', focus]].filter(([, value]) => value),
      accent: '#edabbf', panel: '#5d3846', tag: focus ? `Work / ${focus}` : 'Work',
      testimonial: text('testimonial'), attribution: text('attribution'),
    },
    story: { title, location, photographer: text('photographer'), body, gallery: gallery.length ? gallery : [hero] },
    preview: { src: preview[0], alt: preview[1] },
  };
}

function resolveProject(project: PortfolioProject) {
  const path = workPath(project.slug);
  if (!path) return null;
  const layout = project.templateSlug === null ? undefined : projectTemplates.get(project.templateSlug ?? project.slug);
  if (!layout) {
    const presentation = genericProject(project.fields);
    return presentation && { ...presentation, path };
  }
  const { resolveData } = createResolver(layout.fields, project.fields);
  const work = resolveData(layout.work) as ProjectPresentation['work'];
  const story = resolveData(layout.story) as ProjectPresentation['story'];
  const preview = resolveData(layout.preview) as ProjectPresentation['preview'];
  const gallery = savedProjectGallery(project.fields, false) ?? story.gallery.filter(([src]) => src);
  const hero = work.image ? [work.image, work.alt] as ProjectImage : gallery[0];
  if (!hero) return null;
  return {
    path,
    work: { ...work, image: hero[0], alt: hero[1] },
    story: { ...story, gallery: gallery.length ? gallery : [hero] },
    preview: preview && !preview.src ? { src: hero[0], alt: hero[1] } : preview,
  };
}

export function getPresentation(sourceKey: string, fields: Field[], portfolio?: PortfolioProject[] | null,
  navigation?: NavigationContext & { items: NavigationItem[]; path: string }, stageHeading?: string) {
  if (!Object.hasOwn(templates, sourceKey)) return null;
  const template: Template = templates[sourceKey as keyof typeof templates];
  const definitions = seed.pages.find(page => page.sourceKey === sourceKey)?.fields ?? [];
  const { resolveSlot, resolveData } = createResolver(definitions, fields);
  const { homeData } = template;
  let data: Record<string, unknown> | undefined = homeData && {
    ...(resolveData(homeData) as Record<string, unknown>),
    workPaths: portfolioSeed.projects.map(project => workPath(project.slug)),
  };
  if (homeData && portfolio != null) {
    const { groups, studioPhotoGroups } = homeData;
    const projects = portfolio.map(resolveProject).filter(project => project !== null);
    data = {
      groups: { ...Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, resolveData(group)])),
        work: { entries: projects.map(project => project.work) } },
      projectStories: projects.map(project => project.story),
      indexPreviews: projects.map(project => project.preview),
      studioPhotoGroups: resolveData(studioPhotoGroups),
      workPaths: projects.map(project => project.path),
    };
  }
  let markup = template.html.replace(/\{\{(field_\d+)(:alt)?\}\}/g, (_, key: string, alt?: string) => resolveSlot(key, Boolean(alt)));
  if (sourceKey === 'quote') {
    const configured = fields.find(field => field.key === 'typeform_embed')?.value.trim();
    const defaultEmbed = definitions.find(field => field.key === 'typeform_embed')?.value;
    const id = configured && /^[a-zA-Z0-9_-]{1,32}$/.test(configured)
      ? configured
      : defaultEmbed?.match(/data-tf-live="([a-zA-Z0-9_-]{1,32})"/)?.[1];
    markup = markup.replace('<!-- quote-typeform -->', id
      ? `<div class="quote-embed" data-tf-live="${id}" data-tf-inline-on-mobile></div>`
      : '');
  }
  if (sourceKey === 'index' && stageHeading) {
    markup = markup
      .replace('<h1>', '<h2>').replace('</h1>', '</h2>')
      .replace('<section class="study-home"', '<section class="study-home is-away" inert')
      .replace('<main class="site" inert="">', () => `<main class="site"><h1 class="visually-hidden">${richText(stageHeading, true).replace(/<[^>]+>/g, '')}</h1>`)
      .replace('class="brand" href="#"', 'class="brand" href="/"');
  }
  if (navigation) {
    const { items, path } = navigation;
    markup = markup.replace(/<nav class="stage-nav"[^>]*>[\s\S]*?<\/nav>/, () => renderNavigation(items, path, 'stage', navigation));
    if (sourceKey === 'index') {
      markup = markup
        .replace(/<nav class="home-menu__links"[^>]*>[\s\S]*?<\/nav>/, () => renderNavigation(items, path, 'home-menu', navigation))
        .replace(/<button class="index-button home-index"[^>]*>[\s\S]*?<\/button>/, () => renderNavigation(items, path, 'home-action'));
    }
  }
  return {
    html: markup,
    data: data ? JSON.stringify(data).replaceAll('<', '\\u003c') : null,
  };
}
