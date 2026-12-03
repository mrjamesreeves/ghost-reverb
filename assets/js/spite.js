/**
 * Spite — hero device cycle (page-spite.hbs only).
 *
 * The hero cluster shows the same album on every device, then moves
 * to the next album: each device crossfades to its next screen, one
 * after the other (Mac, iPhone, CarPlay).
 *
 * Markup: [data-spite-cycle] holds devices marked [data-cycle="N"]
 * (N = position in the stagger). Each device stacks its screens as
 * <img>s; the first carries src and .is-on, the rest carry data-src
 * and are fetched one album ahead. A device with a single screen
 * simply holds it.
 *
 * Without JS, or with reduced motion, the first album stays put.
 */

(function () {
  'use strict';

  var root = document.querySelector('[data-spite-cycle]');
  if (!root) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var HOLD = 4200;      // an album rests this long once every device has settled
  var FADE = 1100;      // keep in step with the opacity transition in spite.css
  var STAGGER = 260;    // delay between one device starting and the next

  var stacks = Array.from(root.querySelectorAll('[data-cycle]'))
    .sort(function (a, b) {
      return Number(a.getAttribute('data-cycle')) - Number(b.getAttribute('data-cycle'));
    })
    .map(function (el) { return Array.from(el.querySelectorAll('img')); });

  var count = Math.max.apply(null, stacks.map(function (s) { return s.length; }));
  if (count < 2) return;

  var index = 0;
  var timer = null;
  var inView = true;

  // Fetch album i's screens (no-op once they have a src).
  function load(i) {
    stacks.forEach(function (imgs) {
      var img = imgs[i];
      var src = img && img.getAttribute('data-src');
      if (img && src && !img.getAttribute('src')) img.src = src;
    });
  }

  function ready(i) {
    return stacks.every(function (imgs) {
      var img = imgs[i];
      return imgs.length < 2 || !img || (img.complete && img.naturalWidth > 0);
    });
  }

  // The next screen fades in ON TOP of the current one, which only
  // drops out once it is covered — no dip to the black device body.
  function show(from, to) {
    stacks.forEach(function (imgs, order) {
      if (imgs.length < 2 || !imgs[to]) return;
      setTimeout(function () {
        var prev = imgs[from];
        var next = imgs[to];
        if (prev) prev.classList.remove('is-top');
        next.classList.add('is-top', 'is-on');
        setTimeout(function () {
          if (prev && prev !== next) prev.classList.remove('is-on');
        }, FADE + 60);
      }, order * STAGGER);
    });
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(tick, delay);
  }

  function tick() {
    // Off screen or in a background tab: idle, checking back now and
    // then (the listeners below wake it sooner).
    if (document.hidden || !inView) { schedule(1500); return; }
    var next = (index + 1) % count;
    if (!ready(next)) { load(next); schedule(400); return; }
    show(index, next);
    index = next;
    load((index + 1) % count);
    schedule(HOLD + FADE + STAGGER * (stacks.length - 1));
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && inView) schedule(HOLD / 2);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      var now = entries[0].isIntersecting;
      if (now && !inView) schedule(HOLD / 2);
      inView = now;
    }, { threshold: 0.2 }).observe(root);
  }

  // Start once the page has finished loading, so the extra screens
  // never compete with the first paint.
  function start() {
    load(1);
    schedule(HOLD);
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
