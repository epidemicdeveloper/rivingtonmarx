# Visual QA report

## Approved prototype baseline

All 12 files under `prototypes/` and all 403 supplied assets, including thumbnails, match the corresponding files in `riv1/study-10/` and `riv1/assets/` by SHA-256. The originals were preserved.

A fresh Chromium 158.0.8127.18 baseline captured all ten routes at 390, 1440 and 3440 CSS px plus 14 interaction states. The capture recorded layout measurements at 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560, 3440 and 3840 CSS px. The 16 behavior checks covered menu and Escape handling, portfolio keyboard focus, project and review galleries, work drag and keyboard controls, seven direct links, scroll-synchronized service photography, native quote validation and normal/reduced-motion home behavior. The normal-motion recording includes the photo crossfade, menu-to-Work transition, slide advance and portfolio overlay. [Measurements](../qa/prototype/measurements.json) · [Motion recording](../qa/prototype/index-motion-1440.webm)

At narrower widths the baseline displays a desktop-study notice for the home, press and service pages. Its Reviews route overflows by 25 pixels at 320px. These are baseline observations. Desktop fidelity and the completed mobile layouts use separate measurements.

## Reproduction

Run `node qa/capture-prototype.mjs` from the project root with Playwright and Chromium installed. Set `QA_RECORD_MOTION=1` to record the animated interaction. Set `QA_BROWSER_PATH` or `QA_PLAYWRIGHT_MODULE` to override the executable or module. For implementation comparison, start the production build in demo mode, set `QA_SITE_URL` to its local URL, run `node qa/compare-presentation.mjs`, then run `python qa/presentation-diffs.py` with Pillow installed. A pixel is counted as different when any RGB channel differs by more than 20 on a 0–255 scale. Height differences are included.

## Production-mode visual comparison

The production implementation passed all 120 Chromium layout checks with HTTP 200, visible content, zero document overflow and zero page exceptions. Screenshots used Chromium 158.0.8127.18 at device scale factor 1 with reduced motion. The comparison used matching pointer positions on slideshow states because move and hover interactions intentionally change their image scale.

| Captures | Above-tolerance change |
| --- | --- |
| 20 desktop initial states across all ten routes at 1440 and 3440px | 0.000–0.012% |
| 13 desktop interaction states at 1440px | 0.000–0.127% |
| Quote and Reviews at 390px | 0.000% |
| Home, Press and the six service pages at 390px | Mobile layouts replace the prototype's desktop-study notice. |

On mobile, the entry photographs stack, stage controls move above the copy rail, the overlays scroll independently and service photographs use a shallow sticky row. The Press tiles use two columns on narrow phones. Reviews navigation wraps at 320px, resolving the baseline overflow. [Implementation layout measurements](../qa/implementation/measurements.json) · [Comparison data](../qa/differences/report.json)

## Production-mode E2E, accessibility and lab measurements

The local Next.js production build served demo content. Chromium completed seven E2E tests and all 120 route-width checks. Every page returned HTTP 200, rendered one primary heading and had no detected page exception, missing local media or horizontal overflow. Tests also exercised keyboard focus in both overlays, portrait touch and landscape controls, regular and reduced-motion hero behavior, service navigation and synchronized photography, the review reel, native quote validation, the legacy redirect and 404, and the no-script navigation links.

Axe found zero violations in seven desktop routes and states at 1440 × 900. Local lab LCP was 116–232 ms and CLS was 0–0.0033. The lab measurements came from the local loopback server. Screen-reader and field performance checks remain outstanding. Firefox and WebKit executables were missing from the installed browser cache. [Axe and lab measurements](../qa/implementation/accessibility-and-performance.json)
