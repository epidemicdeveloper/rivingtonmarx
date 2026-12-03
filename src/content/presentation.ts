import seed from '../../wordpress/content-seed.json';
import portfolioSeed from '../../wordpress/portfolio-seed.json';
import templates from './templates.json';
import { escapeMarkup, richText, safeLink } from './rich-text';

type Field = { key: string; value: string; alt?: string | null };
type PortfolioProject = { slug: string; fields: Field[] };
type Slot = { $field: string; alt?: boolean };
type Template = { html: string; homeData?: typeof templates.index.homeData };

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

export function getPresentation(sourceKey: string, fields: Field[], portfolio?: PortfolioProject[] | null) {
  if (!Object.hasOwn(templates, sourceKey)) return null;
  const template: Template = templates[sourceKey as keyof typeof templates];
  const definitions = seed.pages.find(page => page.sourceKey === sourceKey)?.fields ?? [];
  const { resolveSlot, resolveData } = createResolver(definitions, fields);
  let data = template.homeData && resolveData(template.homeData);
  if (template.homeData && portfolio != null) {
    const { groups, studioPhotoGroups } = template.homeData;
    const projects = portfolio.flatMap(project => {
      const layout = projectTemplates.get(project.slug);
      if (!layout) return [];
      const { resolveData } = createResolver(layout.fields, project.fields);
      return [{
        work: resolveData(layout.work),
        story: resolveData(layout.story),
        preview: resolveData(layout.preview),
      }];
    });
    data = {
      groups: { ...Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, resolveData(group)])),
        work: { entries: projects.map(project => project.work) } },
      projectStories: projects.map(project => project.story),
      indexPreviews: projects.map(project => project.preview),
      studioPhotoGroups: resolveData(studioPhotoGroups),
    };
  }
  return {
    html: template.html.replace(/\{\{(field_\d+)(:alt)?\}\}/g, (_, key: string, alt?: string) => resolveSlot(key, Boolean(alt))),
    data: data ? JSON.stringify(data).replaceAll('<', '\\u003c') : null,
  };
}
