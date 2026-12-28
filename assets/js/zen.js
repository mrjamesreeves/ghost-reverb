/**
 * Zen — all client behavior in one place.
 *
 * 1. Mobile menu       — header + footer burgers toggle body.menu-open
 *    (full-screen menu, burger→X morph, scroll lock).
 * 2. Episode numbers   — spans[data-ep] carry internal tag slugs
 *    (hash-mr-N); the matching span gets its number as text.
 * 3. MR grid covers    — each tile resolves /assets/mr/MR{NN}.webp
 *    from its hidden internal-tag spans (zero-padded digits,
 *    uppercased rerun suffixes like 23r → MR23R).
 * 4. Subnav            — marks the entry matching the current URL
 *    (or the first entry on channel pages) and wires the meta-line
 *    prev/next arrows from its neighbors. (Art Diary, Dreams and
 *    Favorite Things have no subnav on their section URL — those are
 *    grids; their posts carry it.)
 * 5. Marginalia        — on MR posts, clones the Download/Podcast
 *    anchors out of the post's first h4 into the right rail, adds a
 *    Tracklist anchor when the post has an <ol>, and fades the rail
 *    out on scroll-down / back in on scroll-up.
 * 6. Nav active state  — the top nav link for the current section
 *    runs black with an underline (.is-active).
 * 7. About page        — drops blank spacer headings/paragraphs, then
 *    folds the /instructions/ post's content into the
 *    [data-instructions] marker placed in the About editor.
 * 8. Auto hairline     — text links with no underline get the sliding
 *    hairline on hover.
 * 8b. Section-grid intro — blank lines in a tag's Description become
 *    paragraph breaks.
 * 9. Grid tile titles  — a hover title too long for its tile steps
 *    down in size until it fits.
 */

(function () {
  'use strict';

  var MR_TAG_RE = /^hash-mr-([0-9a-z]+)$/i;

  // Scripted scrolls (smooth scrollIntoView) jump instantly for
  // visitors who prefer reduced motion; CSS handles the transitions.
  var REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 1. Mobile menu (burger) ---------------------------------------------
  // Both burgers (header + footer) toggle body.menu-open, which shows
  // the full-screen menu and morphs the burger into an X. Scrolling
  // locks while open; Esc closes.

  (function menuToggle() {
    var burgers = document.querySelectorAll('.nav-burger');
    if (!burgers.length) return;

    function setOpen(open) {
      document.body.classList.toggle('menu-open', open);
      burgers.forEach(function (b) {
        b.setAttribute('aria-expanded', String(open));
      });
      // No scrollTo: the menu is a fixed overlay and body.menu-open's
      // overflow:hidden freezes the page where the reader left it.
    }

    burgers.forEach(function (b) {
      b.addEventListener('click', function () {
        setOpen(!document.body.classList.contains('menu-open'));
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });
  })();

  // ---- 1b. Shrinking header --------------------------------------------------
  // The sticky bar tightens (40px -> 10px padding, CSS transition)
  // once the reader is underway. Hysteresis: the shrink itself
  // reflows the page by ~60px, so one shared threshold would
  // oscillate at the boundary.

  (function shrinkNav() {
    var top = document.getElementById('siteTop');
    if (!top) return;
    var shrunk = false;
    function onScroll() {
      var next = shrunk ? window.scrollY > 30 : window.scrollY > 90;
      if (next !== shrunk) {
        shrunk = next;
        top.classList.toggle('is-shrunk', shrunk);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  })();

  // ---- 2. Episode numbers ------------------------------------------------

  document.querySelectorAll('.episode-number').forEach(function (el) {
    var m = (el.getAttribute('data-ep') || '').match(MR_TAG_RE);
    if (m) el.textContent = m[1].toUpperCase();
  });

  // ---- 3. MR grid covers ---------------------------------------------------

  document.querySelectorAll('.mr-grid-tile').forEach(function (tile) {
    var img = tile.querySelector('.mr-grid-cover');
    if (!img) return;
    var part = null;
    tile.querySelectorAll('[data-ep]').forEach(function (span) {
      var m = (span.getAttribute('data-ep') || '').match(MR_TAG_RE);
      if (m && !part) part = m[1];
    });
    if (!part) { tile.remove(); return; }
    if (/^\d+$/.test(part)) part = part.padStart(2, '0');
    // 300px thumbs — the grid renders tiles at ~130px; full covers
    // live in /assets/mr/ for the hero.
    img.src = '/assets/mr/thumb/MR' + part.toUpperCase() + '.webp';
  });

  // ---- 3b. Subnav list numbering -------------------------------------------
  // Numbered lists count newest = N … oldest = 1, zero-padded to two
  // digits (no arithmetic in handlebars).

  document.querySelectorAll('[data-archive-count]').forEach(function (list) {
    var nums = list.querySelectorAll('.archive-num');
    nums.forEach(function (el, i) {
      el.textContent = String(nums.length - i).padStart(2, '0');
    });
  });

  // ---- 4. Subnav: current entry + prev/next arrows -------------------------
  // Every post page (and channel page) ends with its section's full
  // index — the 3-column list, the tile grid (Dreams, Art Diary,
  // Favorite Things, Public Works), or the MR cover grid. Entries
  // carry data-slug, newest-first.

  (function subnav() {
    var entries = Array.from(document.querySelectorAll(
      '.subnav-list a[data-slug], .subnav-tiles a[data-slug], .mr-grid a[data-slug]'
    ));

    // Favorite Things posts: the tiles are the Favorites page's own
    // image cards (partials/subnav-page-tiles.hbs) — no data-slug, and
    // some link off-site. Only the same-site ones are entries. The
    // editor's `sizes` assumes a full-width image; these are ~100px.
    // Yearly Rotation posts get the Rotation page's year tiles the
    // same way, five across (172px); zen.css hides the current one.
    var pageTiles = document.querySelector('.subnav-tiles--page');
    if (pageTiles) {
      var site = window.location.hostname.replace(/^www\./, '');
      entries = Array.from(pageTiles.querySelectorAll('.kg-image-card a[href]'))
        .filter(function (a) { return a.hostname.replace(/^www\./, '') === site; });
      var tileSizes = pageTiles.classList.contains('subnav-tiles--years') ? '172px' : '110px';
      pageTiles.querySelectorAll('img[srcset]').forEach(function (img) {
        img.sizes = tileSizes;
      });
    }
    if (!entries.length) return;

    // Current = the entry whose pathname matches the page URL.
    // Channel pages (/radio/ etc.) match nothing — they show the
    // latest post, i.e. the first entry. A favorites post that has no
    // tile on the Favorites page matches nothing either: no current
    // tile, no arrows.
    var here = window.location.pathname.replace(/\/+$/, '');
    var idx = entries.findIndex(function (a) {
      return new URL(a.href).pathname.replace(/\/+$/, '') === here;
    });
    if (idx === -1) {
      if (pageTiles) return;
      idx = 0;
    }

    var current = entries[idx];
    current.classList.add('is-current');
    current.setAttribute('aria-current', 'page');

    // Prev/next arrows: entries are newest-first, so ← (rev) goes
    // older (down the list) and → (fwd) goes newer (up the list).
    var wrap = document.getElementById('postArrows');
    var prev = document.getElementById('arrowPrev');
    var next = document.getElementById('arrowNext');
    if (!wrap || !prev || !next) return;

    var older = entries[idx + 1];
    var newer = entries[idx - 1];
    if (older) prev.href = older.href; else prev.hidden = true;
    if (newer) next.href = newer.href; else next.hidden = true;
    if (older || newer) wrap.hidden = false;
  })();

  // ---- 4e. Home "Recently" list --------------------------------------------
  // The template fetches SEVEN posts ({{#get}} can't interpolate the
  // hero's id into a filter): drop the row duplicating the hero,
  // trim to six, and swap raw tag names ("Art", "favorites") for the
  // nav's display labels (matched via data-tag). Unsectioned posts
  // read as Notes.

  (function homeRecent() {
    var list = document.getElementById('homeRecent');
    if (!list) return;

    var rows = Array.from(list.querySelectorAll('.home-recent-row'));
    var hero = document.querySelector('.mr-hero--link');
    if (hero) {
      var heroPath = new URL(hero.href).pathname;
      rows = rows.filter(function (row) {
        if (new URL(row.href).pathname === heroPath) {
          row.remove();
          return false;
        }
        return true;
      });
    }
    rows.slice(6).forEach(function (row) { row.remove(); });

    var labels = {};
    document.querySelectorAll('.site-nav-link[data-tag]').forEach(function (a) {
      var tag = a.getAttribute('data-tag');
      if (tag) labels[tag] = a.textContent.trim();
    });
    list.querySelectorAll('.home-recent-section').forEach(function (cell) {
      var tag = cell.getAttribute('data-tag');
      cell.textContent = (tag && labels[tag]) || cell.textContent.trim() || 'Notes';
    });
  })();

  // ---- 4a. Marginalia alignment --------------------------------------------
  // The rail is an absolute spanner whose TOP must sit exactly at the
  // first paragraph of copy. Layout shifts as images load, so align
  // now, again on full load, and on any layout change.

  (function alignRail() {
    var rail = document.getElementById('marginalia');
    if (!rail) return;
    var article = rail.closest('article');
    var content = article && article.querySelector('.post-content');
    if (!article || !content) return;

    function align() {
      rail.style.top =
        (content.getBoundingClientRect().top - article.getBoundingClientRect().top) + 'px';
    }

    align();
    window.addEventListener('load', align);
    window.addEventListener('resize', align);
    // Any layout change inside <main> (lazy images, embeds, font
    // swaps, injected players) can move the copy top after the
    // event-based aligns have fired — re-align on every size change.
    // align() is cheap and idempotent; RO batches per frame.
    if ('ResizeObserver' in window) {
      var mainEl = document.querySelector('.site-main');
      if (mainEl) new ResizeObserver(function () { align(); }).observe(mainEl);
    }
    // Typekit swap can reflow the layout above the copy — re-align
    // once fonts settle.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { align(); });
    }
  })();

  // ---- 4b. Comments fold ---------------------------------------------------
  // Comments stay collapsed behind the meta-line toggle; clicking
  // expands them in place (and scrolls them into view).

  (function commentsFold() {
    document.querySelectorAll('[data-comments-toggle]').forEach(function (btn) {
      var article = btn.closest('article');
      var body = article && article.querySelector('[data-comments-body]');
      if (!body) return;
      btn.addEventListener('click', function () {
        body.hidden = !body.hidden;
        btn.setAttribute('aria-expanded', String(!body.hidden));
        if (!body.hidden) {
          body.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });
  })();

  // ---- 5a. Signup modal ----------------------------------------------------
  // Every [data-signup] trigger opens the modal; Esc or clicking the
  // blurred overlay closes it. The form itself is Ghost's members API.

  (function signupModal() {
    var overlay = document.getElementById('signupOverlay');
    if (!overlay) return;   // member — modal not rendered

    var lastTrigger = null;
    function open() {
      lastTrigger = document.activeElement;
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      var input = overlay.querySelector('.signup-input');
      if (input) setTimeout(function () { input.focus(); }, 300);
    }
    function close() {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      // Hand focus back to the button that opened the modal.
      if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
      lastTrigger = null;
    }

    document.querySelectorAll('[data-signup]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        open();
      });
    });

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) close();
    });
  })();

  // ---- 4c. Hi-quality download links ---------------------------------------
  // Buzzsprout (the podcast host) recompresses episode audio — even
  // its ?download=true links. Rewrite each MR post's Download anchor
  // to the 320kbps stereo master on midnightradio.jamesreeves.co.
  // The /dl/ route serves Content-Disposition: attachment with a
  // titled filename (the `download` attribute is ignored
  // cross-origin, and nginx's static cache skips .htaccess headers
  // on the raw /audio/ URLs). Runs BEFORE the marginalia clone so
  // the rail inherits the rewritten href — data-rail-label keeps the
  // rail's terse voice.

  (function hiFiDownloads() {
    document.querySelectorAll('article[data-slug]').forEach(function (article) {
      // Legacy posts carry a Buzzsprout link — rewrite its href to
      // the /dl/ master route. Link TEXT is left alone everywhere
      // (James manages wording in the editor). Hand-edited posts
      // (Transistor media?download=true, or /dl/) aren't touched.
      var link = article.querySelector('.post-content h4 a[href*="buzzsprout.com"][href*=".mp3"]');
      if (link) {
        var part = null;
        article.querySelectorAll('.episode-number[data-ep]').forEach(function (span) {
          var m = (span.getAttribute('data-ep') || '').match(MR_TAG_RE);
          if (m && !part) part = m[1];
        });
        if (part) {
          if (/^\d+$/.test(part)) part = part.padStart(2, '0');
          link.href = 'https://midnightradio.jamesreeves.co/dl/mr' + part.toLowerCase() + '.mp3';
        }
      }

      // The Podcast link (independent of the download link): a bare
      // Apple link dead-ends non-Apple listeners — route everyone
      // through the universal subscribe page.
      var pod = article.querySelector('.post-content h4 a[href*="podcasts.apple.com"]');
      if (pod) pod.href = 'https://midnightradio.transistor.fm/subscribe';
    });
  })();

  // ---- 4d. Transistor players ----------------------------------------------
  // Posts embedded Buzzsprout's player (crunched audio, dead host).
  // Swap each for the Transistor player of the same episode. The
  // number->embed-id map lives at midnightradio/embeds.php (rebuilt
  // whenever a new episode drops — same pipeline as /traxx). If the
  // fetch fails, the Buzzsprout player stays — degrade, don't break.

  (function transistorPlayers() {
    if (!document.querySelector('div[id^="buzzsprout-player-"]')) return;
    fetch('https://midnightradio.jamesreeves.co/embeds.php')
      .then(function (r) { return r.json(); })
      .then(function (map) {
        document.querySelectorAll('article[data-slug]').forEach(function (article) {
          var holder = article.querySelector('div[id^="buzzsprout-player-"]');
          if (!holder) return;
          var part = null;
          article.querySelectorAll('.episode-number[data-ep]').forEach(function (span) {
            var m = (span.getAttribute('data-ep') || '').match(MR_TAG_RE);
            if (m && !part) part = m[1];
          });
          if (!part) return;
          if (/^\d+$/.test(part)) part = part.padStart(2, '0');
          var id = map['mr' + part.toLowerCase()];
          if (!id) return;
          var f = document.createElement('iframe');
          f.src = 'https://share.transistor.fm/e/' + id;
          f.width = '100%';
          f.height = '180';
          f.setAttribute('frameborder', 'no');
          f.setAttribute('scrolling', 'no');
          f.title = 'Midnight Radio player';
          f.loading = 'lazy';
          holder.replaceWith(f);
        });
      })
      .catch(function () {});
  })();

  // ---- 5. Marginalia -------------------------------------------------------

  (function marginalia() {
    var rail = document.getElementById('marginalia');
    var slot = document.getElementById('marginaliaLinks');
    if (!rail || !slot) return;

    var content = document.querySelector('.post-content');
    if (content) {
      // Download / Podcast live in the post's first h4 (author habit
      // carried over from reverb — one h4, pipe-separated links).
      var h4 = content.querySelector('h4');
      if (h4) {
        h4.querySelectorAll('a').forEach(function (a) {
          var clone = a.cloneNode(true);
          // The long in-body label would overflow the narrow rail.
          if (clone.hasAttribute('data-rail-label')) {
            clone.textContent = clone.getAttribute('data-rail-label');
          }
          slot.appendChild(clone);
        });
      }
      // Tracklist: first ol in the post gets an anchor. Clicking it
      // glides down (48px of breathing room above the list) instead
      // of teleporting.
      var ol = content.querySelector('ol');
      if (ol) {
        ol.id = 'tracklist';
        var t = document.createElement('a');
        t.href = '#tracklist';
        t.textContent = 'Tracklist';
        t.addEventListener('click', function (e) {
          e.preventDefault();
          window.scrollTo({
            top: ol.getBoundingClientRect().top + window.scrollY - 48,
            behavior: REDUCED_MOTION ? 'auto' : 'smooth'
          });
          history.replaceState(null, '', '#tracklist');
        });
        slot.appendChild(t);
      }
    }

    // Stickiness is pure CSS: .marginalia-inner rides below the nav
    // and the absolute spanner releases it at the article's end.
  })();

  // ---- 6. Nav active state -------------------------------------------------
  // The current section's nav link runs black with an underline.
  // Channel + about pages match by path prefix; post pages match the
  // article's tag class (data-tag on the link ↔ post_class on the
  // article); unsectioned articles light up Notes. Design posts and
  // the homepage light nothing.

  (function navActive() {
    var links = Array.from(document.querySelectorAll('.site-nav-link'));
    if (!links.length) return;

    var path = window.location.pathname.replace(/\/+$/, '') + '/';
    var article = document.querySelector('article[data-slug]');
    var active = null;

    links.forEach(function (a) {
      if (active) return;
      var p = new URL(a.href).pathname;
      if (p !== '/' && path.indexOf(p) === 0) active = a;
    });

    if (!active && article) {
      links.forEach(function (a) {
        if (active) return;
        var tag = a.getAttribute('data-tag');
        if (tag && article.classList.contains(tag)) active = a;
      });
      // No section tag → it's a note (skip pages and unlisted Design
      // posts).
      if (!active &&
          article.classList.contains('post') &&
          !article.classList.contains('post--page') &&
          !article.classList.contains('tag-design')) {
        active = links.find(function (a) {
          return new URL(a.href).pathname === '/notebook/';
        }) || null;
      }
    }

    if (active) {
      active.classList.add('is-active');
      active.setAttribute('aria-current', 'page');
    }
  })();

  // ---- 7. About page: fold in /instructions/ -------------------------------
  // page-about.hbs renders the Instructions post hidden after the bio;
  // move it into the <div data-instructions></div> HTML-card marker
  // (placed in the About editor) and unhide. Without the marker it
  // simply unhides in place, after the page content.

  (function aboutInstructions() {
    // Blank headings and paragraphs typed as spacers are dropped, so
    // the About block's sibling spacing in zen.css (image → heading,
    // quotes → next section) sees each section's real neighbours.
    Array.prototype.forEach.call(
      document.querySelectorAll('.page-about .post-content > *'),
      function (el) {
        if (/^(H[2-6]|P)$/.test(el.tagName) && !el.firstChild) el.remove();
      }
    );

    var block = document.getElementById('aboutInstructions');
    if (!block) return;
    var marker = document.querySelector('[data-instructions]');
    if (marker) marker.appendChild(block);
    block.hidden = false;
  })();

  // ---- 8. Auto hairline underline ------------------------------------------
  // Any TEXT link whose computed text-decoration is none gets the
  // sliding hairline on hover (.u-slide, styled in zen.css) — so new
  // no-underline links (marginalia, h5 links, subnav lists, etc.)
  // pick it up without being enumerated. Skips links that already
  // carry a background effect (the class-based sliding underlines),
  // links wrapping images, and contexts with their own hover language
  // (top nav, image grids, wordmark, title, Ghost kg-* cards), and
  // links dressed as buttons (a solid background of their own).

  (function autoUnderline() {
    var SKIP = '.site-nav, .subnav-tiles, .mr-grid, .home-recent, .wordmark, .post-title, [class*="kg-"]';
    document.querySelectorAll('a').forEach(function (a) {
      if (a.closest(SKIP)) return;
      if (a.querySelector('img, svg')) return;
      if (!a.textContent.trim()) return;
      var cs = getComputedStyle(a);
      if (cs.textDecorationLine !== 'none') return;
      if (cs.backgroundImage !== 'none') return;
      if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') return;
      a.classList.add('u-slide');
    });
  })();

  // ---- 8b. Section-grid intro paragraphs ----------------------------------
  // The intro on /dreams/ and /art-diary/ is the tag's Description —
  // one plain-text field. A blank line typed there becomes a real
  // paragraph break here, so it gets the same spacing as any other
  // pair of paragraphs. (Without JS, zen.css's pre-line still shows
  // the breaks, a little looser.) Single line breaks stay as typed.

  (function tagIntro() {
    document.querySelectorAll('.tag-intro').forEach(function (p) {
      var parts = p.textContent.split(/\n[ \t]*\n\s*/)
        .map(function (t) { return t.trim(); })
        .filter(Boolean);
      if (parts.length < 2) return;
      p.textContent = parts[0];
      var last = p;
      parts.slice(1).forEach(function (text) {
        var next = p.cloneNode(false);
        next.textContent = text;
        last.after(next);
        last = next;
      });
    });
  })();

  // ---- 8c. Project tiles: venue lines --------------------------------------
  // A Public Works tile's card shows the post's Excerpt under the
  // title — one plain-text field: a line per line typed, and a blank
  // line starts the next venue. Each venue becomes a block of its own
  // so they sit the comp's 10px apart (without JS, zen.css's pre-line
  // still shows the breaks, a little looser). Older excerpts were
  // typed for the last theme: a literal <br> is dropped and a bullet
  // between venues counts as a blank line.

  document.querySelectorAll('.tile-venue').forEach(function (el) {
    var blocks = el.textContent
      .replace(/<br\s*\/?>/gi, '')
      .split(/\n[ \t]*\n|\s*\u2022\s*/)
      .map(function (block) {
        return block.split('\n')
          .map(function (line) { return line.trim(); })
          .filter(Boolean).join('\n');
      })
      .filter(Boolean);
    el.textContent = '';
    blocks.forEach(function (text) {
      var span = document.createElement('span');
      span.className = 'tile-venue-block';
      span.textContent = text;
      el.appendChild(span);
    });
  });

  // ---- 9. Grid tile titles -------------------------------------------------
  // A tile's hover title (grid pages, section grids, and the tile
  // subnav under a post) is set in zen.css in cqw — hundredths of the
  // tile's width. A long title would run past the tile and be clipped,
  // or break mid-word — so each one that doesn't fit steps down from
  // the stylesheet's size until it does. Sizes stay in cqw, so a fit
  // found at one width holds at every width. Without this (no JS, no
  // container units) the title is simply clipped by the tile.

  (function gridTitles() {
    var caps = document.querySelectorAll(
      '.post--grid .kg-image-card figcaption, .subnav-tiles--page .kg-image-card figcaption, .subnav-tile-title'
    );
    if (!caps.length) return;
    if (!window.CSS || !CSS.supports || !CSS.supports('font-size', '1cqw')) return;

    var MIN = 10, STEP = 1;   // cqw

    // The size the stylesheet gives the title, in cqw of its tile
    // (the title's parent is the container) — read, not repeated
    // here, so changing it in zen.css is the only edit needed.
    function cssSize(cap) {
      var tile = cap.parentElement.clientWidth;
      if (!tile) return 0;
      return Math.round(parseFloat(getComputedStyle(cap).fontSize) / tile * 10000) / 100;
    }

    function fits(cap) {
      var cs = getComputedStyle(cap);
      // Room: the side padding's worth of air above and below too.
      var roomY = cap.clientHeight - 2 * parseFloat(cs.paddingLeft);
      var range = document.createRange();
      range.selectNodeContents(cap);
      var height = range.getBoundingClientRect().height;
      if (height > roomY + 0.5) return false;
      // A word broken mid-way: with breaking switched off the title
      // would take fewer lines. (Asking the browser, not measuring
      // widths — a word a fraction too wide still breaks.)
      cap.style.overflowWrap = 'normal';
      var unbroken = range.getBoundingClientRect().height;
      cap.style.overflowWrap = '';
      return height <= unbroken + 1;
    }

    function fit() {
      caps.forEach(function (cap) {
        var size = cssSize(cap);
        while (size > MIN && !fits(cap)) {
          size -= STEP;
          cap.style.fontSize = size + 'cqw';
        }
      });
    }

    // After the fonts: the fit depends on Bebas's real widths.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    else fit();
  })();

})();
