/* eslint-disable @next/next/no-css-tags, @next/next/no-html-link-for-pages -- The prototype uses page-scoped styles and document-scoped interactions, so navigation loads a fresh document. */
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getPage, getRedirect } from '@/lib/wordpress/content';
import { getDraftId } from '@/lib/wordpress/preview';
import { getPageMetadata, getPageSchema } from '@/lib/wordpress/seo';
import { getPresentation } from '@/content/presentation';
import { richText } from '@/content/rich-text';
import { quoteDelivery } from '@/lib/quote';

type Props = { params: Promise<{ segments?: string[] }> };

const services = ['architectural-design', 'bathroom-design', 'design-build', 'home-remodeling', 'interior-design', 'kitchen-design'];
const legacy = new Map<string, string>([
  ['/index.html', '/'],
  ['/services/denver-interior-design-firm', '/services/interior-design'],
  ['/services/interior-architectural-design', '/services/architectural-design'],
  ...['press', 'quote', 'reviews'].map((key): [string, string] => [`/${key}.html`, `/${key}`]),
  ...services.flatMap((key): [string, string][] => [[`/${key}.html`, `/services/${key}`], [`/${key}`, `/services/${key}`]]),
]);

async function resolvePage(params: Props['params']) {
  const { segments = [] } = await params;
  const path = `/${segments.map(segment => encodeURIComponent(segment).replace(/%[\dA-F]{2}/g, value => value.toLowerCase())).join('/')}`;
  const alias = legacy.get(path);
  if (alias) permanentRedirect(alias);
  const draftId = await getDraftId(path);
  const page = await getPage(path, draftId);
  if (!page) {
    const redirect = await getRedirect(path);
    if (redirect && redirect !== path) permanentRedirect(redirect);
    notFound();
  }
  return { page, draft: Boolean(draftId) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, draft } = await resolvePage(params);
  return getPageMetadata(page, draft);
}

export default async function StudioPage({ params }: Props) {
  const { page, draft } = await resolvePage(params);
  const schema = await getPageSchema(page, draft);
  const template = getPresentation(page.sourceKey, page.fields, page.portfolio);
  const index = page.sourceKey === 'index';
  const hasServiceHeader = services.includes(page.sourceKey) || page.sourceKey === 'press';
  const stylesheet = hasServiceHeader ? 'service-detail' : page.sourceKey;
  const script = hasServiceHeader ? 'service-detail' : page.sourceKey;
  const quoteOnline = page.sourceKey === 'quote' && Boolean(quoteDelivery());

  return <>
    {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />}
    {draft && <form className="preview-exit" action="/api/exit-preview" method="post">
      <button type="submit">Exit draft preview</button>
    </form>}
    {template ? <>
      <link rel="stylesheet" href={`/presentation/${stylesheet}.css`} precedence="prototype" />
      {page.sourceKey === 'press' && <link rel="stylesheet" href="/presentation/press.css" precedence="press" />}
      <link rel="stylesheet" href="/presentation/site.css" precedence="site" />
      <link rel="stylesheet" href={`/presentation/${index ? 'mobile-home' : 'mobile-detail'}.css`} precedence="responsive" />
      <div className="presentation" data-template={page.sourceKey} data-delivery={quoteOnline ? 'resend' : undefined} dangerouslySetInnerHTML={{ __html: template.html }} />
      {index && <noscript><nav className="static-navigation" aria-label="Studio pages">
        {services.map(service => <a key={service} href={`/services/${service}`}>{service.replaceAll('-', ' ')}</a>)}
        <a href="/press">Press</a><a href="/reviews">Reviews</a><a href="/quote">Get a quote</a>
      </nav></noscript>}
      {template.data && <script id="presentation-data" type="application/json" dangerouslySetInnerHTML={{ __html: template.data }} />}
      {/* Classic deferred scripts preserve the prototype's document-scoped interaction model. */}
      <script src={`/presentation/${script}.js`} defer />
    </> : <>
      <link rel="stylesheet" href="/presentation/site.css" precedence="site" />
      <main className="standard-page">
        <a href="/">Rivington Marx Interiors</a>
        <h1>{page.fields.find(field => field.key === 'heading')?.value || page.title}</h1>
        <div dangerouslySetInnerHTML={{ __html: richText(page.fields.find(field => field.key === 'body')?.value ?? '') }} />
      </main>
    </>}
  </>;
}
