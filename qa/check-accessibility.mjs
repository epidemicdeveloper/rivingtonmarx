import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const base = process.env.QA_BASE_URL ?? 'http://127.0.0.1:3055';
const executablePath = process.env.QA_CHROMIUM_PATH;
const browser = await chromium.launch({ executablePath });
const results = [];
const routes = ['/', '/#work', '/#contact', '/services/interior-design', '/press', '/reviews', '/quote'];

try {
  for (const path of routes) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.labMetrics = { lcpMs: null, cls: 0 };
      new PerformanceObserver(entries => {
        for (const entry of entries.getEntries()) window.labMetrics.lcpMs = Math.round(entry.startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(entries => {
        for (const entry of entries.getEntries()) if (!entry.hadRecentInput) window.labMetrics.cls += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(`${base}${path}`, { waitUntil: 'load' });
    if (path.includes('#')) await page.locator('.study-home.is-away').waitFor({ state: 'attached' });
    await page.evaluate(() => document.fonts.ready);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const metrics = await page.evaluate(() => ({
      ...window.labMetrics,
      cls: Number(window.labMetrics.cls.toFixed(4)),
      documentBytes: performance.getEntriesByType('navigation')[0].encodedBodySize,
    }));
    results.push({ path, metrics, violations: axe.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })) });
    await context.close();
  }
  await writeFile('qa/implementation/accessibility-and-performance.json', `${JSON.stringify(results, null, 2)}\n`);
  for (const { path, metrics, violations } of results) console.log(path, metrics, violations.map(item => `${item.id} (${item.targets.length})`));
} finally {
  await browser.close();
}
