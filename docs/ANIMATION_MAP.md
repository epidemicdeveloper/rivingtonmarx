# Animation map

| Area | Trigger | Implementation and timing |
| --- | --- | --- |
| Home hero | Timer while the hero is eligible to rotate | `index.js` preloads the next pair and crossfades the outgoing pair over 2400 ms `ease-in-out`, with a 4000 ms interval. A pause button and reduced-motion preference disable automatic rotation |
| Home to presentation | Hero, menu destination, direct hash or portfolio selection | `index.js` changes the active group and `index.css` animates the home cover away. The active section receives focus |
| Project and content decks | Arrows, drag, keyboard, wheel and menu | `index.js` aligns the media track to `stage-viewport` width and updates the copy track. `index.css` owns the transform and section swap transitions |
| Portfolio index | Open, hover and keyboard focus | `index.js` controls the preview swap with a 190 ms delay and focus containment. Escape and Close return focus |
| Project details | Open, image arrows and gallery wheel | `index.js` updates the image stack and story. Gallery wheel movements are locked briefly to avoid skipping images. Caption and image transitions live in `index.css` |
| Design principles | Disclosure activation | `index.js` updates expanded and inert state. The CSS reveal preserves card content and reading order |
| Service galleries | Heading crosses the visible gallery threshold | `service-detail.js` synchronizes on animation frames. The CSS track moves vertically over 720 ms; the narrow layout uses a threshold below the stacked gallery |
| Review reel | Buttons, keyboard, drag scroll and desktop wheel | `reviews.js` uses native scroll snapping, with smooth scroll when motion is enabled |

All transitions use the relevant page stylesheet and its reduced-motion rules. The mobile CSS changes placement and touch target size while keeping the same event and animation model. Browser navigation disposes of page-level listeners and timers.
