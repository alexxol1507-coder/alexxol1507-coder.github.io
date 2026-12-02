/* Храм Смоленской иконы Божией Матери в Фили-Давыдкове — общие скрипты сайта */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };

  // ---------- шапка: тень при прокрутке, кнопка «наверх» ----------
  var header = $('.header'), totop = $('.totop'), ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.pageYOffset || root.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (totop) {
      var on = y > 700;
      if (on && totop.hidden) totop.hidden = false;
      totop.classList.toggle('is-on', on);
    }
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  if (totop) totop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  // ---------- блокировка прокрутки без «прыжка» ----------
  var locks = 0;
  function lock(on) {
    locks += on ? 1 : -1;
    if (locks < 0) locks = 0;
    root.style.overflow = locks ? 'hidden' : '';
  }

  // ---------- мобильное меню ----------
  var drawer = $('#drawer'), openers = $$('.burger, .js-menu');
  function setExpanded(v) { openers.forEach(function (b) { b.setAttribute('aria-expanded', v ? 'true' : 'false'); }); }
  function openDrawer() {
    if (!drawer || !drawer.hidden) return;
    drawer.hidden = false;
    void drawer.offsetWidth; drawer.classList.add('is-open');
    setExpanded(true);
    lock(true);
    var f = $('.drawer__close', drawer); if (f) f.focus({ preventScroll: true });
  }
  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open');
    setExpanded(false);
    lock(false);
    setTimeout(function () { if (!drawer.classList.contains('is-open')) drawer.hidden = true; }, 320);
  }
  openers.forEach(function (b) { b.addEventListener('click', function () { if (drawer && !drawer.hidden) closeDrawer(); else openDrawer(); }); });
  if (drawer) {
    drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('.drawer__close')) closeDrawer(); });
    $$('a', drawer).forEach(function (a) { a.addEventListener('click', function () { closeDrawer(); }); });
  }

  // ---------- выпадающие меню: открываются наведением (мышь) и нажатием (палец, клавиатура) ----------
  function closeSubs(except) { $$('.has-sub.is-open').forEach(function (x) { if (x !== except) { x.classList.remove('is-open'); var b = $('.nav__btn', x); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
  $$('.has-sub > .nav__btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var li = b.parentNode, open = !li.classList.contains('is-open');
      closeSubs(li);
      li.classList.toggle('is-open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  doc.addEventListener('click', function (e) { if (!e.target.closest('.has-sub')) closeSubs(); });
  // клавиатура: меню закрывается, когда фокус уходит за его пределы
  $$('.has-sub').forEach(function (li) {
    li.addEventListener('focusout', function (e) { if (!e.relatedTarget || !li.contains(e.relatedTarget)) { li.classList.remove('is-open'); var b = $('.nav__btn', li); if (b) b.setAttribute('aria-expanded', 'false'); } });
  });

  // ---------- клавиша Esc ----------
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDrawer(); closeLb(); closeSubs(); }
  });

  // ---------- лайтбокс ----------
  var lb = $('#lightbox'), lbImg = lb && $('img', lb), lbCount = lb && $('.lightbox__count', lb), group = [], idx = 0, lastFocus = null;
  function showLb(i) {
    if (!group.length) return;
    idx = (i + group.length) % group.length;
    var a = group[idx];
    lbImg.removeAttribute('src');
    lbImg.width = +a.getAttribute('data-w') || 800;
    lbImg.height = +a.getAttribute('data-h') || 600;
    lbImg.src = a.getAttribute('href');
    lbImg.alt = (a.querySelector('img') || {}).alt || '';
    if (lbCount) lbCount.textContent = group.length > 1 ? (idx + 1) + ' / ' + group.length : '';
    // подгружаем соседние фото заранее
    [idx + 1, idx - 1].forEach(function (k) { var n = group[(k + group.length) % group.length]; if (n) { var im = new Image(); im.src = n.getAttribute('href'); } });
    var one = group.length < 2;
    $('.lightbox__prev', lb).hidden = one; $('.lightbox__next', lb).hidden = one;
  }
  function openLb(a) {
    var box = a.closest('[data-lb-group], .gallery, .masonry') || doc;
    group = $$('a[data-lb]', box);
    lastFocus = a;
    lb.hidden = false;
    void lb.offsetWidth; lb.classList.add('is-open');
    lock(true);
    showLb(group.indexOf(a));
    $('.lightbox__close', lb).focus({ preventScroll: true });
  }
  function closeLb() {
    if (!lb || lb.hidden) return;
    lb.classList.remove('is-open');
    lock(false);
    setTimeout(function () { if (!lb.classList.contains('is-open')) { lb.hidden = true; lbImg.removeAttribute('src'); } }, 220);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  if (lb) {
    doc.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-lb]');
      if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); openLb(a); }
    });
    lb.addEventListener('click', function (e) {
      if (e.target.closest('.lightbox__prev')) return showLb(idx - 1);
      if (e.target.closest('.lightbox__next')) return showLb(idx + 1);
      if (e.target.closest('.lightbox__close') || e.target === lb || e.target.classList.contains('lightbox__fig')) closeLb();
      if (e.target.closest('.lightbox__close')) e.preventDefault();
    });
    doc.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'ArrowRight') showLb(idx + 1);
      if (e.key === 'ArrowLeft') showLb(idx - 1);
    });
    var sx = 0, sy = 0;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showLb(idx + (dx < 0 ? 1 : -1));
      else if (dy > 90) closeLb();
    }, { passive: true });
  }

  // ---------- фильтр новостей ----------
  var filters = $$('.filter[data-filter]'), news = $('#news');
  if (filters.length && news) {
    var cards = $$('.ncard', news), seps = $$('.month-sep', news);
    function apply(cat) {
      filters.forEach(function (b) { var on = b.getAttribute('data-filter') === cat; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      var shown = {};
      cards.forEach(function (c) { var ok = cat === 'all' || c.getAttribute('data-cat') === cat; c.classList.toggle('is-hidden', !ok); if (ok) shown[c.getAttribute('data-month')] = 1; });
      seps.forEach(function (s) { s.classList.toggle('is-hidden', !shown[s.getAttribute('data-month')]); });
      try { sessionStorage.setItem('hf-news-filter', cat); } catch (e) {}
    }
    filters.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-filter')); }); });
    var saved = null, nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    if (nav.type === 'back_forward') { try { saved = sessionStorage.getItem('hf-news-filter'); } catch (e) {} }
    var fromHash = (location.hash || '').replace('#', '');
    var start = filters.some(function (b) { return b.getAttribute('data-filter') === fromHash; }) ? fromHash : saved;
    if (start && start !== 'all' && filters.some(function (b) { return b.getAttribute('data-filter') === start; })) apply(start);
  }

  // ---------- копирование ----------
  $$('.js-copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-copy'), span = $('span', b), old = span ? span.textContent : '';
      function done(ok) { if (span) { span.textContent = ok ? 'Скопировано' : 'Выделите и скопируйте'; setTimeout(function () { span.textContent = old; }, 2000); } }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(v).then(function () { done(true); }, function () { done(fallback(v)); });
      else done(fallback(v));
    });
  });
  function fallback(v) {
    try { var t = doc.createElement('textarea'); t.value = v; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; doc.body.appendChild(t); t.select(); var ok = doc.execCommand('copy'); doc.body.removeChild(t); return ok; } catch (e) { return false; }
  }

  // ---------- расписание: прошедшие дни, печать ----------
  $$('.js-past').forEach(function (b) {
    b.addEventListener('click', function () {
      var list = b.closest('.sched-panel').querySelector('.days');
      var hide = !list.classList.toggle('hide-past');
      b.textContent = hide ? 'Скрыть прошедшие дни' : 'Показать прошедшие дни';
      b.setAttribute('aria-pressed', hide ? 'true' : 'false');
    });
  });
  $$('.js-print').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });
  // прокрутка к сегодняшнему дню при переходе по ссылке #today
  if (location.hash === '#segodnya') { var td = $('.day.is-today'); if (td) td.scrollIntoView({ block: 'center' }); }

  // ---------- видео: на странице только обложка, ролик загружается по нажатию ----------
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('.vplay');
    if (!b) return;
    var v = doc.createElement('video');
    v.controls = true; v.playsInline = true; v.preload = 'auto';
    v.width = +b.getAttribute('data-w') || 720; v.height = +b.getAttribute('data-h') || 1280;
    var img = b.querySelector('img'); if (img) v.poster = img.currentSrc || img.src;
    v.src = b.getAttribute('data-src');
    b.parentNode.replaceChild(v, b);
    v.focus({ preventScroll: true });
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  });

  // ---------- видео: одновременно играет только одно ----------
  doc.addEventListener('play', function (e) {
    if (e.target.tagName !== 'VIDEO') return;
    $$('video').forEach(function (v) { if (v !== e.target && !v.paused) v.pause(); });
  }, true);
})();
