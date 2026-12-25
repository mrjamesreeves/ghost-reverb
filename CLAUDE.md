# Working on this project

## SLOW THE FUCK DOWN

James would rather a task take 3x as long if it means getting it right. Do not optimize for speed or for the fewest tool calls. Optimize for the result being correct on the first delivery.

If you find yourself rushing through a sequence of edits to "ship" a change, stop. Verify each step. The fastest path is almost never the right one when design work is involved.

## Inspect, don't theorize

When something renders wrong in the browser, **inspect the actual computed state before reasoning about it.**

- Run `getComputedStyle(el)` on the affected element and compare to expected values.
- Check `getBoundingClientRect()`, computed font-size, computed display, computed width — whatever's relevant.
- Look at the cascade. Check the cascade in `assets/css/zen.css` before adding overrides.

Do not reason from screenshots about pixel math, character widths, font metrics, or viewport sizes. Query the DOM. One `getComputedStyle` call beats five paragraphs of estimation.

## Verify against the design before declaring done

Before saying a feature is finished, **open the page in the browser and compare it side-by-side to the Figma file** (or whatever design source was provided).

- Take a screenshot of the rendered page.
- Pull up the Figma node referenced in the original request.
- Visually compare: proportions, spacing, type size, colors, alignment.
- If there's a discrepancy, fix it before reporting. Do not surface "it's done" and let James catch the mismatch.

If no design file was referenced, still take a screenshot and re-read the user's description against what's on screen. Catch your own gaps before James has to.

## No overlays, no drop shadows

Do not add gradient overlays, dark scrims, shadow layers on top of images, or **box-shadow drop shadows on any element**. The framework should be crisp — any shadows, gradients, or vignettes are handled inside the source image itself. If text needs to be readable on top of an image, that's a content problem (use a different image or move the text), not a CSS problem (don't add a `linear-gradient` div on top).

`box-shadow: none` (resetting a shadow) and `box-shadow: inset ...` (used as a 1-pixel border substitute) are fine. Outset/drop shadows like `box-shadow: 0 4px 4px rgba(0,0,0,0.15)` are not — strip them when you encounter them.

## Project context

- Ghost CMS theme called `zen` at `/Users/jamesreeves/Dev/Zen/` (repo: ghost-reverb — main is now zen; the old reverb theme is archived at the `reverb` branch and `reverb-final` tag, and stays installed in Ghost admin as rollback).
- Local dev: Ghost install at `/Users/jamesreeves/Desktop/fresh`, serving `http://localhost:2371/`. This folder is symlinked in as a theme named `zen`.
- Design source: the "Zen" page of the jamesreeves.co-2026 Figma file.
- One centered column, typography-led: Bebas Neue Pro (titles only — no Expanded), IBM Plex Serif (19px/1.6 body; 16px for titles in lists), Franklin Gothic URW for everything else: Medium 12px caps at 0.05em tracking for labels/actions/nav/wordmark (one shared rule near the top of zen.css), Book in mixed case for small running text. All via Typekit (`use.typekit.net/eer6kbs.css`); IBM Plex Sans stays in the kit only for the legacy product pages.
- Nav (Zen 2.0): always-visible flat row — black wordmark left, 7 Franklin links at #999 right; the current section runs black + underlined (zen.js `.is-active`, matched by path prefix, then the article's `tag-*` class via each link's `data-tag`, then Notes as the unsectioned fallback). Below 900px the row becomes the burger's full-screen menu.
- Header block (desktop row, ≥900px; Figma 382-3 / 411-3718 / 427-2): the sticky bar is 108px and `.site-main` adds 42px of padding, so content that opens with an image starts at y150; an article that opens with its title (`.post > .post-body-col:first-child` — Books, posts without a feature image) starts at y200. It is padding, not a margin under the bar, because a margin collapses into the first element's own top margin. The Spite pages opt out in spite.css (drawn against the bare 108px bar); the 404 subtracts the 42px (it hangs from the window height). The burger layout (≤899) is separate: 28px under the bar.
- Section URLs (/radio/, /dreams/, /art-diary/, /favorites/, /public-works/, /notebook/) are routes.yaml routes rendering channel-*.hbs. Radio, Public Works and Notes have no landing page — ONE post per page (the latest, via post-view.hbs) with the section's full index as a bottom subnav. Art Diary, Dreams and Favorite Things open on a GRID instead (see Grid pages and Section grids below). Favorite Things, only while its grid page is unpublished, falls back to opening on a RANDOM post: partials/shuffle.hbs (an inline script inside the channel's `{{#get}}`) does a `location.replace` to a random post URL, hiding `<main>` via `html.is-shuffling` during the handoff; the latest post still renders as the no-JS fallback. Post pages (post.hbs) render the same subnav, dispatched by `{{#has tag}}`. Subnav flavors: 3-col numbered list (subnav-list.hbs — Dreams/Favorites/Public Works; subnav-notebook.hbs for Notes with 8 stacked paged queries), 8-up 3:2 thumb grid (subnav-art.hbs), MR cover grid (mr-grid.hbs). zen.js marks `.is-current` (by pathname, first entry on channels) and wires the meta-line prev/next arrows from the entries.
- /about/ uses page-about.hbs: the /instructions/ post renders hidden after the bio and zen.js moves it into a `<div data-instructions></div>` HTML card placed in the About editor (unhides in place if no marker).
- Ghost gotchas learned the hard way: `{{#get}}` does NOT interpolate route-level context in filters (post-scope attributes like `{{primary_tag.slug}}` DO work — documented related-posts pattern); Ghost 6 caps `{{#get}}` at 100 posts (stack paged literal queries — see subnav-notebook.hbs); `{{#has tag}}` matches display NAMES not slugs; `kg-*` classes are emitted at runtime by the Ghost editor and must stay styled; routes.yaml + redirects.json are NOT auto-deployed (upload via Settings → Labs); MR episode numbers resolve client-side from internal `#mr-N` tags.
- /spite/ is page-spite.hbs (Ghost auto-selects page-{slug}.hbs over the custom template set in the editor; a NEW template file needs a Ghost restart locally before it's picked up). Its copy is hardcoded in the template, its styles are assets/css/spite.css (loaded only there via default.hbs's `{{{block "head"}}}`), and its images are exports of the Figma "Spite" file's DC 4 frame (1131:1611, 1512px canvas) in assets/spite/v2/. Headings use Neue Haas Grotesk Display (must be in the Typekit kit; falls back to NHG Text).
- /spite-terms-privacy/ is page-spite-terms-privacy.hbs: the product page's masthead over `{{content}}` — its text stays in the Ghost editor (h2 sections, h4 sub-heads, paragraphs, lists), and the "TERMS + PRIVACY" block in spite.css lays that flat run out in two columns (h2 left, the rest right) with grid auto-placement. There is no Figma comp for it. The local Ghost DB only has this page as a fixture added 2026-12-04 (text copied from live).
- Grid pages (/good-books/, Figma jamesreeves.co 427-2; /favorites/, 437-28) share partials/grid-page.hbs and the GRID PAGES block in zen.css, scoped to the article's `.post--grid` class, not a slug. The whole page is written in the Ghost editor as a flat run and laid out with grid auto-placement: paragraphs = intro; a bulleted list = the "see also" row of label-voice links (the paragraph right before it becomes the small italic lead-in); an H2/H3 = a year label; each image card = one 2:3 tile (5 across at 900px, 4 below 900, 3 on phones) whose image link is the tile's link and whose caption is the title shown on hover (#333 tile, Bebas; hidden on touch screens). Ghost's cards.min.css loads AFTER zen.css and adds a top margin to consecutive image cards — the block's doubled `.post.post--grid` selectors exist to outrank it.
- /good-books/ is page-good-books.hbs (/books/ stays free for James's own books). /favorites/ is still the routes.yaml route → channel-favorites.hbs, which now pulls in the Ghost PAGE with slug `favorites` via `{{#get "pages"}}` (no routes upload needed; page-favorites.hbs exists so the editor preview shows the grid). If that page is unpublished the channel falls back to the old behavior (random favorites post + numbered subnav). Posts tagged favorites keep their numbered subnav. The local Ghost DB only has both pages as fixtures (good-books 2026-12-23, favorites 2026-12-24; mock tiles in content/images/2026/12/*-fixture-*.png).
- Section grids (/dreams/, /art-diary/; no Figma comp — "the Favorite Things system, fed by feature images", 2026-12-24): channel-dreams.hbs and channel-art-diary.hbs render partials/grid-tag.hbs — the same `.post--grid` layout, one tile per post in the tag, newest first, made from the post's feature image (cropped to 2:3), linked to the post, with the post title as the hover title. Nothing is hand-maintained: tag a post and give it a feature image. The tiles are deliberately written in the editor's own image-card markup (figure.kg-image-card > a > img + figcaption) so the GRID PAGES rules apply unchanged. The page title is hardcoded per channel; the intro paragraph is the tag's Description from Ghost admin (`@root.tag.description`, via the route's `data: tag.*`), printed only when filled in. A post with no feature image gets a #333 tile with its title always showing (`.is-imageless`). Same 100-post `{{#get}}` cap as everywhere. Posts keep their subnavs (numbered list / thumb grid), whose title links back to the grid.
- Grid hover titles are fitted by zen.js (section 9, all `.post--grid` pages): a title too tall for its tile, or with a word that would break mid-way, steps down from the comp's 20.93cqw a notch at a time until it fits. Sizes are in cqw so one fit holds at every width.
- Legacy product pages (custom-spite.hbs — no page uses it since the terms page got its own template — and custom-metal.hbs) carry a scoped "Zen compatibility layer" at the top of their inline <style> — reverb's tokens (--font-big, --color-hover, etc.) and layout wrappers (.content.outer, .inner-wide, .radio-content-wrapper), lifted from the archived reverb branch. They render under Zen's nav/footer. (page-static.hbs is gone — /static/ is hosted outside Ghost.)
- The theme is single-mode (light only). Do not add dark-mode CSS.
