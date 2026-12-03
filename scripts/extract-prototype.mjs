import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { parse, parseFragment, serialize } from 'parse5';

const read = (path) => readFile(path, 'utf8');
const writeJson = (path, object) => writeFile(path, `${JSON.stringify(object, null, 2)}\n`);
const asset = (value) => value.replaceAll('../assets/', '/assets/');
const serviceKeys = ['interior-design', 'kitchen-design', 'bathroom-design', 'home-remodeling', 'design-build', 'architectural-design'];
const pathFor = (key) => key === 'index' ? '/' : serviceKeys.includes(key) ? `/services/${key}` : `/${key}`;
const publicUrl = (value) => asset(value).replace(/^\.\/([\w-]+)\.html(?=#|$)/, (_, key) => pathFor(key));
const normalizeMarkup = (value) => asset(value).replace(/\.\/([\w-]+)\.html(?=["'#])/g, (_, key) => pathFor(key));
const text = (node) => node.value ?? (node.childNodes ?? []).map(text).join('');
const get = (node, attr) => node?.attrs?.find(({name}) => name === attr)?.value;
const hasClass = (node, name) => get(node, 'class')?.split(/\s+/).includes(name);
const rawText = (parentNode, value) => ({ nodeName: '#text', value, parentNode });

function find(node, name) {
  if (node.tagName === name) return node;
  return (node.childNodes ?? []).map(child => find(child, name)).find(Boolean);
}

function defineFields() {
  const fields = [];
  const add = (section, label, type, value, alt) => {
    const key = `field_${String(fields.length + 1).padStart(3, '0')}`;
    fields.push({ key, section, label, type, value, ...(alt !== undefined && {alt}) });
    return key;
  };
  return { fields, add };
}

function slotMarkup(body, add) {
  let chapter = 0;
  function visit(node, section) {
    if (hasClass(node, 'mobile-gate') || node.tagName === 'script') return false;
    if (hasClass(node, 'detail-chapter')) section = `Service chapter ${++chapter}`;
    else if (node.tagName === 'header' || node.tagName === 'nav') section = 'Navigation';
    else if (node.tagName === 'footer') section = 'Footer';
    else if (hasClass(node, 'detail-gallery')) section = 'Service gallery';
    else if (hasClass(node, 'study-home')) section = 'Home introduction';
    else if (hasClass(node, 'index-overlay')) section = 'Portfolio index';
    else if (hasClass(node, 'project-view')) section = 'Project controls';
    else if (hasClass(node, 'left-rail')) section = 'Presentation controls';
    else if (node.tagName === 'form') section = 'Project inquiry';

    const override = node.attrs?.find(a => a.name === (node.tagName === 'img' ? 'src' : 'href'));
    if (override && node.tagName === 'img') {
      const alt = node.attrs.find(a => a.name === 'alt');
      const label = alt?.value || (override.value.includes('logo') ? 'Brand logo' : 'Decorative image');
      const key = add(section, label.slice(0, 95), 'image', asset(override.value), alt?.value ?? '');
      override.value = `{{${key}}}`;
      if (alt) alt.value = `{{${key}:alt}}`;
    } else if (override && !override.value.startsWith('#')) {
      const label = text(node).trim() || get(node, 'aria-label') || 'Link';
      override.value = `{{${add(section, `${label.slice(0, 70)} destination`, 'url', publicUrl(override.value))}}}`;
    } else if (override) override.value = publicUrl(override.value);

    if (node.tagName === 'option') return true;
    const directText = text(node).trim();
    const label = directText.slice(0, 80);
    if (hasClass(node, 'detail-body')) {
      const key = add(section, 'Editorial body', 'wysiwyg', normalizeMarkup(serialize(node)));
      node.childNodes = [rawText(node, `{{${key}}}`)];
    } else if (directText && (/^h[1-6]$/.test(node.tagName) || ['p', 'blockquote', 'figcaption'].includes(node.tagName)) &&
      !node.childNodes.some(child => ['img', 'figure', 'div', 'p', 'ul', 'ol', 'blockquote'].includes(child.tagName))) {
      const hasMarkup = node.childNodes.some(child => child.tagName);
      const type = hasMarkup ? 'inline' : (directText.length > 120 ? 'textarea' : 'text');
      const value = hasMarkup ? normalizeMarkup(serialize(node)) : directText;
      node.childNodes = [rawText(node, `{{${add(section, label, type, value)}}}`)];
    } else if (node.childNodes) {
      node.childNodes = node.childNodes.filter(child => visit(child, section));
    }
    if (node.nodeName === '#text' && node.value.trim() && node.parentNode.tagName !== 'noscript') {
      const [, before, value, after] = node.value.match(/^(\s*)(\S[\s\S]*?)(\s*)$/);
      node.value = `${before}{{${add(section, value.slice(0, 80), value.length > 120 ? 'textarea' : 'text', value)}}}${after}`;
    }
    return true;
  }
  body.childNodes = body.childNodes.filter(node => visit(node, 'Page content'));
  return serialize(body);
}

function extractHome(script, add) {
  const source = script.slice(script.indexOf('      const indexPreviews ='), script.indexOf('      let activeGroup'));
  const studio = script.slice(script.indexOf('      const studioPhotoGroups ='), script.indexOf('      const studioSlides ='));
  const data = runInNewContext(`${source}\n${studio}\n({indexPreviews, groups, projectStories, studioPhotoGroups})`, {}, {timeout: 500});
  data.indexPreviews = data.groups.work.entries.map(entry => data.indexPreviews[entry.short] ?? null);
  const field = (section, label, type, value, alt) => ({ $field: add(section, label, type, value, alt) });
  const imagePair = ([src, alt, ...dimensions], section, label) => {
    const image = field(section, label, 'image', asset(src.startsWith('../') ? src : `../assets/${src}`), alt);
    return [image, { ...image, alt: true }, ...dimensions];
  };
  function walk(value, section, key) {
    if (typeof value === 'string') {
      if (!value || ['accent', 'feature', 'slug', 'position', 'step', 'flyout'].includes(key)) return value;
      const type = /^(https?:|mailto:|tel:|\.\/|#)/.test(value) ? 'url'
        : ['content', 'serviceBody'].includes(key) ? 'wysiwyg'
        : /<[^>]+>/.test(value) ? 'inline' : value.length > 120 ? 'textarea' : 'text';
      return field(section, value.replace(/<[^>]+>/g, '').slice(0, 72) || key, type,
        type === 'url' ? publicUrl(value) : normalizeMarkup(value));
    }
    if (Array.isArray(value)) {
      if (key === 'gallery') return value.map((pair, index) => imagePair(pair, section, `Gallery photograph ${index + 1}`));
      return value.map((item) => walk(item, section, key));
    }
    if (!value || typeof value !== 'object') return value;
    const result = {};
    for (const [name, item] of Object.entries(value)) {
      if (['image', 'second', 'src'].includes(name) && typeof item === 'string' && item.startsWith('../assets/')) {
        const altName = name === 'second' ? 'secondAlt' : 'alt';
        const replacement = field(section, value[altName] || 'Presentation photograph', 'image', asset(item), value[altName] ?? '');
        result[name] = replacement;
        result[altName] = { ...replacement, alt: true };
      } else if (!['alt', 'secondAlt'].includes(name)) result[name] = walk(item, section, name);
    }
    return result;
  }
  return {
    groups: Object.fromEntries(Object.entries(data.groups).map(([group, {entries}]) => [group, {
      entries: entries.map((entry, index) => walk(entry, `${group} · slide ${index + 1}`, 'entry')),
    }])),
    projectStories: data.projectStories.map((story, index) => walk(story, `Portfolio · story ${index + 1}`, 'story')),
    indexPreviews: data.indexPreviews.map((item, index) => walk(item, `Portfolio · preview ${index + 1}`, 'preview')),
    studioPhotoGroups: data.studioPhotoGroups.map((photos, index) => photos.map((pair, image) => imagePair(pair, `Studio · gallery ${index + 1}`, `Studio photograph ${image + 1}`))),
  };
}

function extractPortfolio({ groups, projectStories, indexPreviews }, homeFields) {
  const slugs = [
    'the-pink-pony', 'tailored-in-stone', 'adventures-in-moodsetting', 'parlors-power',
    'beyond-the-pale', 'midcentury-globetrotter', 'in-the-studio', 'east-meets-rest',
    'midwinter-muse', 'the-nile-nocturne',
  ];
  const entries = groups.work.entries;
  if ([entries, projectStories, indexPreviews].some(items => items.length !== slugs.length)) {
    throw new Error('Update the Portfolio seed mapping when the prototype project list changes.');
  }
  const definitions = new Map(homeFields.map(field => [field.key, field]));
  return slugs.map((slug, index) => {
    const work = entries[index], story = projectStories[index], preview = indexPreviews[index];
    const fields = new Set();
    function collect(value) {
      if (!value || typeof value !== 'object') return;
      if (value.$field) fields.add(value.$field);
      else Object.values(value).forEach(collect);
    }
    [work, story, preview].forEach(collect);
    return {
      slug,
      title: definitions.get(work.short.$field).value.replaceAll('&amp;', '&'),
      fields: [...fields].sort().map(key => definitions.get(key)),
      work, story, preview,
    };
  });
}

function extractNavigation(templates, homeFields) {
  const legacyFields = {};
  for (const [source, template] of Object.entries(templates)) {
    // The quote's enquiry back link and social links are contextual.
    const fields = [...template.html.matchAll(/<nav class="(?:stage-nav|home-menu__links)"[^>]*>[\s\S]*?<\/nav>/g)]
      .flatMap(([nav]) => [...nav.matchAll(/\{\{(field_\d+)\}\}/g)].map(([, key]) => key));
    if (source === 'index') {
      const homeAction = /<button class="index-button home-index"[^>]*>[\s\S]*?<\/button>/.exec(template.html)?.[0] ?? '';
      fields.push(...[...homeAction.matchAll(/\{\{(field_\d+)\}\}/g)].map(([, key]) => key));
    }
    if (fields.length) legacyFields[source] = [...new Set(fields)].sort();
  }

  const fields = new Map(homeFields.map(field => [field.key, field.value]));
  const slot = value => /^\{\{(field_\d+)\}\}$/.exec(value?.trim() ?? '')?.[1];
  const resolve = value => fields.get(slot(value)) ?? value;
  const elementChildren = node => node.childNodes.filter(child => child.tagName);
  function byClass(node, name) {
    if (hasClass(node, name)) return node;
    return (node.childNodes ?? []).map(child => byClass(child, name)).find(Boolean);
  }
  function link(node, role = null, anchor) {
    const label = text(node).trim();
    const href = get(node, 'href');
    const target = anchor ?? resolve(href);
    return {
      label: resolve(label),
      href: target.startsWith('#') ? '/' + target : target,
      role,
      legacy: { label: slot(label), href: slot(href) },
    };
  }
  const home = parseFragment(templates.index.html);
  const stage = byClass(home, 'stage-nav');
  const items = elementChildren(byClass(stage, 'nav-list')).map(node => {
    if (hasClass(node, 'services-menu')) {
      return {
        ...link(find(node, 'a'), 'services'),
        children: elementChildren(byClass(node, 'services-menu__choices')).map(child => link(child)),
      };
    }
    const role = get(node, 'data-group');
    return link(node, role, role && '/#' + role);
  });
  const [portfolio, quote] = elementChildren(byClass(stage, 'stage-actions'));
  items.push(link(portfolio, 'portfolio', '/#portfolio'), link(quote, 'quote'));
  return { items, legacyFields };
}

export async function extractPrototype() {
  await mkdir('src/content', {recursive: true});
  await mkdir('wordpress', {recursive: true});
  const pages = [], templates = {};
  for (const file of (await readdir('prototypes')).filter(file => file.endsWith('.html'))) {
    const sourceKey = file.slice(0, -5);
    const document = parse(await read(`prototypes/${file}`), {scriptingEnabled: false});
    const body = find(document, 'body');
    if (sourceKey === 'index') {
      const downgrade = (node) => {
        if (node.tagName === 'h1' && hasClass(node, 'title')) node.tagName = node.nodeName = 'h2';
        for (const child of node.childNodes ?? []) downgrade(child);
      };
      downgrade(body);
    }
    const head = find(document, 'head');
    const { fields, add } = defineFields();
    const pageTitle = text(find(head, 'title'));
    const description = head.childNodes.find(node => get(node, 'name') === 'description');
    const script = find(body, 'script');
    const homeData = sourceKey === 'index' ? extractHome(text(script), add) : undefined;
    const html = slotMarkup(body, add);
    templates[sourceKey] = { html, ...(homeData && {homeData}) };
    pages.push({ sourceKey, path: pathFor(sourceKey), title: sourceKey === 'index' ? 'Rivington Marx Interiors' : pageTitle.replace(' — Rivington Marx / Study 10', ' | Rivington Marx Interiors'), description: sourceKey === 'index' ? 'Luxury interior design from Rivington Marx Interiors. Denver based. Projects nationwide.' : get(description, 'content') ?? '', fields });
  }
  await writeJson('src/content/templates.json', templates);
  await writeJson('wordpress/content-seed.json', {pages});
  const homeFields = pages.find(page => page.sourceKey === 'index').fields;
  await writeJson('wordpress/portfolio-seed.json', { projects: extractPortfolio(templates.index.homeData, homeFields) });
  await writeJson('wordpress/navigation-seed.json', extractNavigation(templates, homeFields));
}

await extractPrototype();

