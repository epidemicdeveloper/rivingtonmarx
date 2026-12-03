# Rivington Marx Interiors

Next.js App Router frontend for the Rivington Marx prototype. WordPress, ACF and WPGraphQL supply site content. AIOSEO supplies page metadata. Resend can deliver project inquiries once a sender and destination are configured.

## Local development

Use Node.js 22 or newer. The lockfile pins Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3 and Playwright 1.57.0.

```sh
npm ci
npm run dev
```

The app defaults to the supplied WP Engine backend. For an offline run, copy .env.example to .env.local and set SITE_CONTENT_MODE=demo. Live mode requires the Rivington Headless plugin and published pages on WordPress. The default development URL is `http://localhost:3000`. Set `SITE_ORIGIN` to the actual URL when testing origin-sensitive actions. See [.env.example](.env.example) for runtime configuration.

## Build and verify

```sh
npm run typecheck
npm run lint
npm run build
npx playwright install chromium firefox webkit
npm test
node --test tests/integration/*.test.mjs
```

The build prepares static assets from the approved files. The browser test runner opens the production build on port 3055. Set `QA_BASE_URL` to test a running build. The local demo discourages indexing. Browser and integration tests use demo content or disposable fixtures.

## Project guides

- [Architecture](docs/ARCHITECTURE.md) and [source code map](docs/CODE_MAP.md)
- [Developer guide](docs/DEVELOPER_GUIDE.md) and [CMS editor guide](docs/CMS_GUIDE.md)
- [ACF fields](docs/ACF_FIELD_MAP.md), [GraphQL](docs/GRAPHQL_GUIDE.md), [cache and revalidation](docs/CACHE_AND_REVALIDATION.md), and [SEO](docs/SEO_GUIDE.md)
- [Prototype audit](docs/PROTOTYPE_AUDIT.md), [animations](docs/ANIMATION_MAP.md), and [design tokens](docs/DESIGN_TOKENS.md)
- [Deployment and rollback](docs/DEPLOYMENT_GUIDE.md) and [test results](docs/TEST_REPORT.md)

