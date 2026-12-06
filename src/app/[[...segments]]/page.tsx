/* eslint-disable @next/next/no-css-tags, @next/next/no-html-link-for-pages -- The prototype uses page-scoped styles and document-scoped interactions, so navigation loads a fresh document. */
import type { Metadata } from 'next';
import Script from 'next/script';
import { notFound, permanentRedirect } from 'next/navigation';
import { getAboutSlides, getNavigation, getPage, getRedirect, portfolioWithPreview } from '@/lib/wordpress/content';
import { getDraft } from '@/lib/wordpress/preview';
import { getPageMetadata, getPageSchema } from '@/lib/wordpress/seo';
import { getPresentation } from '@/content/presentation';
import { aboutAlias, aboutRoutes, aboutSlide } from '@/content/about';
import { workRoot } from '@/content/work';
import { renderNavigation } from '@/content/navigation';
import { richText } from '@/content/rich-text';
import { quoteDelivery } from '@/lib/quote';
import navigationSeed from '../../../wordpress/navigation-seed.json';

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
  const aboutCanonical = aboutAlias(segments);
  if (aboutCanonical) {
    const slides = await getAboutSlides();
    const target = slides === null ? aboutCanonical : slides.find(slide => slide.index === aboutSlide(aboutCanonical))?.path;
    if (target && target !== path) permanentRedirect(target);
  }
  const draft = await getDraft(path);
  const page = await getPage(path, draft?.id, draft?.revisionId);
  if (!page) {
    if (draft) notFound();
    const redirect = await getRedirect(path);
    if (redirect && redirect !== path) permanentRedirect(redirect);
    notFound();
  }
  return { page, draft: Boolean(draft) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, draft } = await resolvePage(params);
  return getPageMetadata(page, draft);
}

export default async function StudioPage({ params }: Props) {
  const { page, draft } = await resolvePage(params);
  const [schema, navigation, slides] = await Promise.all([
    getPageSchema(page, draft),
    page.sourceKey === 'quote' ? null : getNavigation(),
    page.sourceKey === 'quote' ? null : getAboutSlides(),
  ]);
  const identity = /^about-([0-4])$/.exec(page.sourceKey);
  const requestedAboutSlide = identity ? Number(identity[1]) : slides === null ? aboutSlide(page.path)
    : slides.find(slide => slide.path === page.path)?.index;
  const workRoute = page.sourceKey === 'work' || page.sourceKey === 'portfolio';
  const home = requestedAboutSlide === undefined && !workRoute ? null : await getPage('/');
  const aboutIndex = home ? requestedAboutSlide : undefined;
  const layout = home ?? page;
  const aboutPaths = slides === null ? [] : aboutRoutes.map((_, index) =>
    slides.find(slide => slide.index === index)?.path ?? null);
  const aboutFields = new Map((slides ?? []).flatMap(slide => slide.fields).map(field => [field.key, field]));
  if (identity) {
    for (const field of page.fields) aboutFields.set(field.key, field);
  }
  const fields = layout.sourceKey === 'index'
    ? layout.fields.filter(field => !aboutFields.has(field.key)).concat([...aboutFields.values()])
    : layout.fields;
  const stageHeading = page.sourceKey === 'work' ? 'Work'
    : workRoute ? page.title : aboutIndex === undefined ? undefined
      : page.fields[0]?.value || page.title;
  const project = workRoute && draft ? page.portfolio?.[0] : undefined;
  const portfolio = project && home ? portfolioWithPreview(home, project) : layout.portfolio;
  const menus = home || (layout.sourceKey === 'index' && slides !== null) ? navigation ?? navigationSeed.items : navigation;
  const navigationContext = {
    path: page.path,
    aboutPath: slides !== null ? aboutPaths[0] : aboutIndex !== undefined ? aboutRoutes[0].path : null,
    aboutActive: aboutIndex !== undefined,
    workPath: workRoot,
    workActive: workRoute,
  };
  const template = getPresentation(layout.sourceKey, fields, portfolio,
    menus === null ? undefined : { items: menus, ...navigationContext }, stageHeading);
  const index = layout.sourceKey === 'index';
  const hasServiceHeader = services.includes(page.sourceKey) || page.sourceKey === 'press';
  const stylesheet = hasServiceHeader ? 'service-detail' : layout.sourceKey;
  const script = stylesheet;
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
      <div className="presentation" data-template={layout.sourceKey} data-about-slide={aboutIndex} data-about-paths={index ? JSON.stringify(aboutPaths) : undefined} data-work-route={workRoute ? page.path : undefined} data-delivery={quoteOnline ? 'resend' : undefined} dangerouslySetInnerHTML={{ __html: template.html }} />
      {index && menus !== null && <noscript>
        <div className="static-navigation" dangerouslySetInnerHTML={{ __html: renderNavigation(menus, page.path, 'standard', navigationContext) }} />
      </noscript>}
      {index && menus === null && <noscript><nav className="static-navigation" aria-label="Studio pages">
        {services.map(service => <a key={service} href={`/services/${service}`}>{service.replaceAll('-', ' ')}</a>)}
        <a href="/press">Press</a><a href="/reviews">Reviews</a><a href="/quote">Get a quote</a>
      </nav></noscript>}
      {template.data && <script id="presentation-data" type="application/json" dangerouslySetInnerHTML={{ __html: template.data }} />}
      {/* The prototype mutates the rendered document, so wait for React hydration. */}
      <Script src={`/presentation/${script}.js`} strategy="afterInteractive" />
    </> : <>
      <link rel="stylesheet" href="/presentation/site.css" precedence="site" />
      <header dangerouslySetInnerHTML={{ __html: renderNavigation(navigation ?? navigationSeed.items, page.path, 'standard', navigationContext) }} />
      <main className="standard-page">
        <a href="/">Rivington Marx Interiors</a>
        <h1>{page.fields.find(field => field.key === 'heading')?.value || page.title}</h1>
        <div dangerouslySetInnerHTML={{ __html: richText(page.fields.find(field => field.key === 'body')?.value ?? '') }} />
      </main>
    </>}
  </>;
}
