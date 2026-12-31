/* Pulang, Lagi · page controller.
   Scrolling stays the browser's own: nothing here captures the wheel, the
   touch or the keys, and nothing changes the page height. The music simply
   plays at one steady level from the first press to the last note. */
(function () {
  'use strict';

  var docEl = document.documentElement;
  docEl.classList.add('js');

  var body = document.body;
  var enterBtn = document.getElementById('enter');
  var curtain = document.getElementById('curtain');
  var rail = document.getElementById('rail');
  var railFill = document.getElementById('railFill');
  var railNow = document.getElementById('railNow');
  var railLinks = Array.prototype.slice.call(document.querySelectorAll('[data-rail]'));
  var main = document.getElementById('jalan');
  var started = false;
  var ticking = false;
  var currentBab = 'door';
  var curtainTimer = null;
  var pointerTravel = false;

  function readY() { return window.scrollY || window.pageYOffset || 0; }

  function openDoor() {
    body.classList.remove('before-start');
    body.classList.add('started');
    docEl.classList.add('started');
    started = true;
    enterBtn.tabIndex = -1;
    enterBtn.setAttribute('aria-hidden', 'true');
    enterBtn.blur();
    if (main) main.setAttribute('tabindex', '-1');
    /* let the light pass, then hand the screen to the road */
    if (curtain) {
      curtain.classList.add('flash');
      void curtain.offsetWidth;
      curtain.classList.add('pass');
      window.clearTimeout(curtainTimer);
      curtainTimer = window.setTimeout(function () { curtain.classList.remove('flash', 'pass'); }, 2500);
    }
    window.PulangMusic.start();
    window.PulangScene.startIntro();
    schedule();
  }

  function chapterAt(y) {
    var mid = y + window.innerHeight * 0.42;
    var found = 'ringan';
    railLinks.forEach(function (a) {
      var sec = document.getElementById(a.getAttribute('data-rail'));
      if (!sec) return;
      var top = sec.getBoundingClientRect().top + y;
      if (mid >= top - 1) found = a.getAttribute('data-rail');
    });
    return found;
  }

  function updateRail(bab, y) {
    if (!rail) return;
    var max = docEl.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    if (railFill) railFill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (bab !== currentBab) {
      var leaving = bab === 'surat' || currentBab === 'surat';
      currentBab = bab;
      body.setAttribute('data-chapter', bab);
      railLinks.forEach(function (a, idx) {
        var on = a.getAttribute('data-rail') === bab;
        a.classList.toggle('is-current', on);
        if (on) {
          a.setAttribute('aria-current', 'true');
          if (railNow) railNow.textContent = ('0' + (idx + 1)) + ' · ' + (a.getAttribute('data-short') || '');
        } else {
          a.removeAttribute('aria-current');
        }
      });
      if (leaving) body.classList.toggle('in-letter', bab === 'surat');
      schedule();
    }
    /* the letter never sits inside a passing storm cloud */
    if (window.PulangScene && window.PulangScene.setLetter) window.PulangScene.setLetter(currentBab === 'surat');
  }

  function frame() {
    ticking = false;
    if (!started) return;
    var y = readY();
    window.PulangScene.update(y);
    updateRail(chapterAt(y), y);
  }

  function schedule() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(frame);
  }

  function setupReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    /* chapter headings arrive like titles on a dark screen: softly, in order */
    Array.prototype.forEach.call(document.querySelectorAll('.chap-head > .chap-eyebrow, .chap-head > .chap-title, .chap-head > .chap-lede'), function (el) {
      el.classList.add('reveal');
      if (!items.indexOf) return;
      items.push(el);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chap-head > .chap-title'), function (el) { el.classList.add('reveal-title'); });
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.1 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* soft hand-off when a "next chapter" link is used: a brief dip to dusk so the
     jump does not feel like a cut. The scroll itself is the browser's.
     A keyboard reader can land on a chapter link before it has scrolled into
     view, so show it and its surroundings at once, never behind an invisible
     reveal. Keyboard travel is direct and never uses the dip. */
  function setupFocusReveal() {
    /* keyboard travel goes straight there, so the focused link is on screen
       at once; a pointer or a wheel brings the softer glide back */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') docEl.classList.add('key-nav');
    }, true);
    document.addEventListener('pointerdown', function () { docEl.classList.remove('key-nav'); }, true);
    document.addEventListener('wheel', function () { docEl.classList.remove('key-nav'); }, { capture: true, passive: true });
    document.addEventListener('focusin', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.reveal') : null;
      if (!el) return;
      el.classList.add('is-in');
      if (el.classList.contains('next')) {
        var chapter = el.closest('.chapter');
        if (chapter) {
          Array.prototype.forEach.call(chapter.querySelectorAll('.reveal'), function (item) {
            if (item.getBoundingClientRect().top < window.innerHeight) item.classList.add('is-in');
          });
        }
      }
    });
  }

  /* The browser has already brought the link into view when focus arrives;
     the dip above is only for pointer travel, never for a keyboard reader. */
  function onPointerChapterTravel(e) {
    if (!e.isTrusted || (e.pointerType === 'keyboard')) return false;
    if (e.pointerType === 'mouse' && e.button !== 0) return false;
    return true;
  }

  function setupChapterLinks() {
    document.addEventListener('pointerdown', function (e) { pointerTravel = onPointerChapterTravel(e); }, true);
    document.addEventListener('mousedown', function (e) { if (!('PointerEvent' in window)) pointerTravel = onPointerChapterTravel(e); }, true);
    document.addEventListener('keydown', function () { pointerTravel = false; }, true);
    document.addEventListener('click', function (e) {
      var viaPointer = pointerTravel;
      pointerTravel = false;
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var href = a.getAttribute('href');
      if (!href || href.length < 2) return;
      var target = document.getElementById(href.slice(1));
      if (!target) return;
      if (href === '#depan') {
        e.preventDefault();
        goBackToDoor();
        return;
      }
      if (!started) {
        if (href === '#surat') {
          e.preventDefault();
          openDoor();
          window.setTimeout(function () {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            target.setAttribute('tabindex', '-1');
            try { target.focus({ preventScroll: true }); } catch (err) { /* older browsers */ }
          }, 140);
        }
        return;
      }
      var far = Math.abs((target.getBoundingClientRect().top + readY()) - readY()) > window.innerHeight * 1.6;
      if (!far || !curtain || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var isMain = a.classList.contains('next') || a.closest('.rail-list');
      if (!isMain || !viaPointer) return;
      e.preventDefault();
      var dest = target;
      curtain.classList.remove('returning');
      curtain.classList.add('dip');
      window.clearTimeout(curtainTimer);
      /* move focus with the reader once the dip has started */
      curtainTimer = window.setTimeout(function () {
        dest.scrollIntoView({ behavior: 'auto', block: 'start' });
        if (dest === document.getElementById('surat')) {
          dest.setAttribute('tabindex', '-1');
          try { dest.focus({ preventScroll: true }); } catch (err) { /* older browsers */ }
        }
        schedule();
        curtain.classList.remove('dip');
        curtain.classList.add('returning');
        window.setTimeout(function () { curtain.classList.remove('returning'); }, 1100);
      }, 160);
    });
  }

  function goBackToDoor() {
    curtain.classList.remove('dip', 'returning');
    curtain.classList.add('dip');
    window.clearTimeout(curtainTimer);
    curtainTimer = window.setTimeout(function () {
      started = false;
      window.PulangMusic.reset();
      window.scrollTo(0, 0);
      body.classList.remove('started', 'in-letter');
      body.classList.add('before-start');
      docEl.classList.remove('started');
      enterBtn.removeAttribute('tabindex');
      enterBtn.removeAttribute('aria-hidden');
      railLinks.forEach(function (a) { a.classList.remove('is-current'); a.removeAttribute('aria-current'); });
      if (railNow) railNow.textContent = '';
      currentBab = 'door';
      body.setAttribute('data-chapter', 'door');
      if (railFill) railFill.style.transform = 'scaleX(0)';
      window.PulangScene.backToDoor();
      enterBtn.focus({ preventScroll: true });
      curtain.classList.remove('dip');
      curtain.classList.add('returning');
      window.setTimeout(function () {
        curtain.classList.remove('returning');
        if (!document.body.classList.contains('started')) started = false;
      }, 1000);
    }, 260);
  }

  function init() {
    window.PulangMusic.init();
    window.PulangScene.init();
    setupReveal();
    setupFocusReveal();
    setupChapterLinks();

    enterBtn.addEventListener('click', function () {
      if (!started) openDoor();
    });

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', function () {
      window.PulangScene.refresh();
      schedule();
    }, { passive: true });
    window.addEventListener('orientationchange', function () {
      window.PulangScene.refresh();
      schedule();
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
