import { parseFragment, serialize, type DefaultTreeAdapterMap } from 'parse5';

type Parent = DefaultTreeAdapterMap['parentNode'];
type Child = DefaultTreeAdapterMap['childNode'];

const inlineTags = new Set(['a', 'br', 'em', 'i', 'b', 'strong', 'span', 'small', 'sup', 'sub', 'mark']);
const blockTags = new Set([...inlineTags, 'p', 'ul', 'ol', 'li', 'blockquote', 'section', 'div', 'figure', 'figcaption', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr']);
const structuralClasses = new Set([
  'service-scope', 'detail-list', 'detail-callout', 'detail-quote', 'detail-icon-list',
  'detail-offerings', 'detail-steps', 'detail-differences', 'detail-step-number',
  'about-first-name', 'detail-review', 'detail-review-stars', 'detail-review-caption',
]);
const discardedTags = new Set(['script', 'style', 'iframe', 'template', 'svg', 'math', 'object', 'embed', 'input', 'form']);
const legacyPaths = new Map([
  ['/services/denver-interior-design-firm/', '/services/interior-design'],
  ['/services/interior-architectural-design/', '/services/architectural-design'],
  ['/projects/', '/#work'],
  ['/services/', '/#services'],
]);

export function escapeMarkup(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function googleMapEmbedUrl(value: string): string {
  const iframe = value.startsWith('<') && parseFragment(value).childNodes.find(
    node => 'tagName' in node && node.tagName === 'iframe',
  );
  const src = iframe && 'attrs' in iframe ? iframe.attrs.find(attr => attr.name === 'src')?.value : value;
  return src && /^https:\/\/www\.google\.com\/maps\/embed\?pb=[^\s<>"'\\]+$/.test(src) ? src : '';
}

export function safeLink(value: string, media = false): string {
  const link = value.trim();
  if (!link || /[\u0000-\u001f\u007f\\]/.test(link) || link.startsWith('//')) return '';
  if (link.startsWith('/')) return media && !link.startsWith('/assets/') ? '' : link;
  if (!media && link.startsWith('#')) return link;
  try {
    const url = new URL(link);
    if (!media && ['mailto:', 'tel:'].includes(url.protocol)) return url.href;
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    const configuredWordPress = process.env.WORDPRESS_GRAPHQL_URL;
    const cmsOrigin = configuredWordPress ? new URL(configuredWordPress).origin : '';
    if (media) return url.href;
    if (url.origin === cmsOrigin && !url.pathname.startsWith('/wp-content/')) return `${url.pathname}${url.search}${url.hash}`;
    if (['rivingtonmarx.com', 'www.rivingtonmarx.com'].includes(url.hostname)) {
      const mapped = legacyPaths.get(url.pathname);
      if (mapped) return mapped;
      if (url.pathname === '/') return `/${url.search}${url.hash}`;
    }
    return url.href;
  } catch {
    return '';
  }
}

function sanitizeChildren(parent: Parent, allowed: Set<string>): Child[] {
  return parent.childNodes.flatMap((node): Child[] => {
    if (node.nodeName === '#text') return [node];
    if (!('tagName' in node) || discardedTags.has(node.tagName)) return [];
    if (node.tagName === 'h1') node.tagName = node.nodeName = 'h2';
    node.childNodes = sanitizeChildren(node, allowed);
    if (!allowed.has(node.tagName)) return node.childNodes;
    node.attrs = node.attrs.flatMap((attribute) => {
      if (node.tagName === 'a' && attribute.name === 'href') {
        const value = safeLink(attribute.value);
        return value ? [{name: 'href', value}] : [];
      }
      if (attribute.name === 'class') {
        const value = attribute.value.split(/\s+/).filter(token => structuralClasses.has(token)).join(' ');
        return value ? [{name: 'class', value}] : [];
      }
      if (attribute.name === 'role' && attribute.value === 'list' && ['ul', 'ol'].includes(node.tagName)) return [attribute];
      if (attribute.name === 'aria-hidden' && attribute.value === 'true' && node.tagName === 'span') return [attribute];
      return [];
    });
    return [node];
  });
}

export function richText(value: string, inline = false): string {
  const fragment = parseFragment(value);
  fragment.childNodes = sanitizeChildren(fragment, inline ? inlineTags : blockTags);
  return serialize(fragment);
}
