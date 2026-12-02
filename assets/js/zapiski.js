/* «Подать записку»: форма, предпросмотр, список записок, отправка на сервер храма */
(function () {
  'use strict';
  var CFG = window.NOTES, HINTS = window.NAME_HINTS || {}, ASK = window.NAME_ASK || {};
  if (!CFG) return;
  var doc = document;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var form = $('#note-form'), namesBox = $('#names'), checkout = $('#checkout'), donePanel = $('#done');
  var KEY = 'hramfili.notes.v1';
  var TYPES = { zdravie: 'О здравии', upokoenie: 'Об упокоении' };
  var CHURCH = { smol: 'Храм Смоленской иконы Божией Матери', georg: 'Приписной храм великомученика Георгия Победоносца' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function type() { return ($('input[name="type"]:checked', form) || {}).value || 'zdravie'; }
  function kindOf(t) { var el = $('input[name="kind-' + t + '"]:checked', form); return el ? el.value : CFG.kinds[t][0].id; }
  function kindInfo(t, id) { var a = CFG.kinds[t]; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return a[0]; }
  function crossSvg() { return '<svg class="cross" viewBox="0 0 24 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 1.5v29M8.6 5.2h6.8M4.6 10.4h14.8M7.6 21.2l8.8 4"/></svg>'; }
  function fmtDate(iso) { if (!iso) return 'с ближайшего богослужения'; var p = iso.split('-'); var M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']; return 'с ' + (+p[2]) + ' ' + M[+p[1] - 1] + ' ' + p[0] + ' г.'; }

  // ---------- хранилище (черновик списка) ----------
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(KEY) || '[]') || []; if (!Array.isArray(cart)) cart = []; } catch (e) { cart = []; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }

  // ---------- имена ----------
  function prefixOptions(t) { return CFG.prefixes[t].map(function (p) { return '<option value="' + esc(p[0]) + '">' + (p[0] ? esc(p[0]) + ' — ' : '') + esc(p[1]) + '</option>'; }).join(''); }
  function rowHtml(t) {
    return '<div class="name-row"><select class="input js-prefix" aria-label="Пометка к имени">' + prefixOptions(t) + '</select>' +
      '<input class="input input--name js-name" type="text" inputmode="text" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="30" placeholder="Например: Иоанна" aria-label="Имя">' +
      '<button class="icon-btn js-del" type="button" aria-label="Удалить имя"><svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg></button></div>';
  }
  function rows() { return $$('.name-row', namesBox); }
  function addRow(focus) {
    if (rows().length >= CFG.maxNames) { msg('form-msg', 'warn', 'В одной записке — не более ' + CFG.maxNames + ' имён. Для остальных имён добавьте ещё одну записку.'); return; }
    namesBox.insertAdjacentHTML('beforeend', rowHtml(type()));
    var r = rows(); if (focus) $('.js-name', r[r.length - 1]).focus();
    update();
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }
  function normalize(v) {
    v = v.replace(/[^А-Яа-яЁё\-\s]/g, '').replace(/\s+/g, ' ').replace(/^\s+/, '');
    return v.split(/([\s-])/).map(function (p) { return /[\s-]/.test(p) ? p : (p ? cap(p) : p); }).join('');
  }
  // правильные формы (родительный падеж) — для них подсказка не нужна
  var GOOD = {};
  Object.keys(HINTS).forEach(function (k) { GOOD[HINTS[k]] = 1; });
  function suggestion(name) {
    var n = name.trim(); if (!n) return null;
    if (GOOD[n]) return null;
    if (HINTS[n]) return HINTS[n] === n ? null : { fix: HINTS[n], text: 'В записке пишут: «' + HINTS[n] + '»' };
    if (ASK[n]) return { fix: null, text: ASK[n] };
    // мужские имена на -ий в именительном падеже: Евфимий → Евфимия
    if (/[^а-яё]?[А-ЯЁ][а-яё]+ий$/.test(n) && n.length > 4) return { fix: n.replace(/ий$/, 'ия'), text: 'В родительном падеже: «' + n.replace(/ий$/, 'ия') + '»' };
    return null;
  }
  function renderHint(row) {
    var input = $('.js-name', row), v = input.value.trim(), old = row.nextElementSibling;
    if (old && old.classList.contains('name-hint')) old.parentNode.removeChild(old);
    var s = suggestion(v);
    if (!s) return;
    var div = doc.createElement('div');
    div.className = 'name-hint';
    div.innerHTML = '<span>' + esc(s.text) + '</span>' + (s.fix ? '<button type="button">Исправить</button>' : '');
    if (s.fix) div.querySelector('button').addEventListener('click', function () { input.value = s.fix; renderHint(row); update(); input.focus(); });
    row.parentNode.insertBefore(div, row.nextSibling);
  }
  namesBox.addEventListener('input', function (e) {
    if (!e.target.classList.contains('js-name')) return;
    var el = e.target, pos = el.selectionStart, before = el.value;
    var v = normalize(el.value);
    if (v !== before) { el.value = v; try { el.setSelectionRange(Math.min(pos, v.length), Math.min(pos, v.length)); } catch (x) {} }
    el.classList.remove('is-invalid');
    update();
  });
  namesBox.addEventListener('change', function (e) { if (e.target.classList.contains('js-prefix')) update(); });
  namesBox.addEventListener('focusout', function (e) { if (e.target.classList.contains('js-name')) { e.target.value = e.target.value.trim(); renderHint(e.target.closest('.name-row')); } });
  namesBox.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.classList.contains('js-name')) {
      e.preventDefault();
      var r = rows(), i = r.indexOf(e.target.closest('.name-row'));
      if (i === r.length - 1) addRow(true); else $('.js-name', r[i + 1]).focus();
    }
  });
  namesBox.addEventListener('click', function (e) {
    var b = e.target.closest('.js-del'); if (!b) return;
    var row = b.closest('.name-row'), h = row.nextElementSibling;
    if (rows().length <= 1) { $('.js-name', row).value = ''; $('.js-prefix', row).value = ''; }
    else { if (h && h.classList.contains('name-hint')) h.parentNode.removeChild(h); row.parentNode.removeChild(row); }
    update();
  });
  $('#add-name').addEventListener('click', function () { addRow(true); });

  // ---------- тип записки ----------
  $$('input[name="type"]', form).forEach(function (r) {
    r.addEventListener('change', function () {
      var t = type();
      form.setAttribute('data-type', t);
      rows().forEach(function (row) {
        var sel = $('.js-prefix', row), v = sel.value;
        sel.innerHTML = prefixOptions(t);
        if ($$('option', sel).some(function (o) { return o.value === v; })) sel.value = v;
      });
      update();
    });
  });
  $$('.kinds input', form).forEach(function (r) { r.addEventListener('change', update); });
  $('#note-date').addEventListener('change', update);
  $('#note-church').addEventListener('change', update);
  // дата: не раньше сегодняшней (по Москве)
  (function () { var H = window.HC; if (!H) return; var d = new Date(H.today); var iso = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); $('#note-date').min = iso; })();

  // ---------- текущая записка ----------
  function current() {
    var t = type(), names = [];
    rows().forEach(function (row) {
      var n = $('.js-name', row).value.trim(), p = $('.js-prefix', row).value;
      if (n) names.push({ name: n, prefix: p });
    });
    return { type: t, kind: kindOf(t), names: names, date: $('#note-date').value || '', church: $('#note-church').value };
  }
  function nameStr(x) { return (x.prefix ? x.prefix + ' ' : '') + x.name; }
  function update() {
    var n = current(), k = kindInfo(n.type, n.kind), paper = $('#paper');
    paper.classList.toggle('paper--u', n.type === 'upokoenie');
    $('#paper-title').textContent = TYPES[n.type];
    $('#paper-kind').textContent = k.t;
    $('#paper-names').innerHTML = n.names.length ? n.names.map(function (x) { return '<li>' + esc(nameStr(x)) + '</li>'; }).join('') : '<li class="empty">Имена появятся здесь</li>';
    $('#paper-foot').textContent = CHURCH[n.church] + ' · ' + fmtDate(n.date);
    var c = rows().length;
    $('#names-count').textContent = 'Строк: ' + c + ' из ' + CFG.maxNames;
    $('#add-name').disabled = c >= CFG.maxNames;
  }

  // ---------- проверка и добавление ----------
  function msg(id, kind, text) {
    var box = $('#' + id); if (!box) return;
    if (!text) { box.innerHTML = ''; return; }
    var cls = kind === 'ok' ? 'notice--ok' : kind === 'err' ? 'notice--err' : 'notice--gold';
    box.innerHTML = '<div class="notice ' + cls + '"><svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/></svg><span>' + text + '</span></div>';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = current(), bad = false;
    rows().forEach(function (row) {
      var input = $('.js-name', row), v = input.value.trim();
      var wrong = v && (v.replace(/[\s-]/g, '').length < 2 || /[^А-Яа-яЁё\s-]/.test(v));
      input.classList.toggle('is-invalid', !!wrong); if (wrong) bad = true;
    });
    if (!n.names.length) { msg('form-msg', 'err', 'Впишите хотя бы одно имя.'); var f = $('.js-name', namesBox); if (f) f.focus(); return; }
    if (bad) { msg('form-msg', 'err', 'Проверьте имена: используйте русские буквы, без цифр и знаков.'); return; }
    if (cart.length >= CFG.maxNotes) { msg('form-msg', 'err', 'За один раз можно подать не более ' + CFG.maxNotes + ' записок.'); return; }
    cart.push(n); save(); renderCart();
    msg('form-msg', 'ok', 'Записка «' + TYPES[n.type].toLowerCase() + '» добавлена в список. Можно добавить ещё одну или перейти к отправке.');
    resetNames();
    $('#cart').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  function resetNames() {
    namesBox.innerHTML = rowHtml(type()) + rowHtml(type()) + rowHtml(type());
    update();
  }
  $('#clear-form').addEventListener('click', function () { resetNames(); msg('form-msg'); });

  // ---------- список ----------
  function price(n) { var k = kindInfo(n.type, n.kind); return k.price ? k.price * (k.perName ? n.names.length : 1) : 0; }
  function renderCart() {
    var list = $('#cart-list');
    list.innerHTML = cart.map(function (n, i) {
      var k = kindInfo(n.type, n.kind);
      return '<li class="cart__item' + (n.type === 'upokoenie' ? ' u' : '') + '">' + crossSvg() + '<div style="min-width:0"><b>' + TYPES[n.type] + ' · ' + esc(k.t) + '</b><span>' + esc(n.names.map(nameStr).join(', ')) + '</span></div>' +
        '<button class="icon-btn" type="button" data-del="' + i + '" aria-label="Удалить записку"><svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>';
    }).join('');
    $('#cart-empty').hidden = cart.length > 0;
    $('#cart-count').textContent = cart.length;
    var sum = cart.reduce(function (s, n) { return s + price(n); }, 0);
    $('#cart-total').hidden = !sum; $('#cart-sum').textContent = sum.toLocaleString('ru-RU') + ' ₽';
    $('#to-checkout').disabled = !cart.length;
  }
  $('#cart-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-del]'); if (!b) return;
    cart.splice(+b.getAttribute('data-del'), 1); save(); renderCart();
    if (!cart.length && !checkout.hidden) showForm();
  });

  // ---------- шаги ----------
  var layoutBox = form.closest('.notes-layout'), paperBox = $('#paper'), toBtn = $('#to-checkout');
  function stage(s) {
    form.hidden = s !== 'form'; checkout.hidden = s !== 'checkout'; donePanel.hidden = s !== 'done';
    paperBox.hidden = s !== 'form'; toBtn.hidden = s !== 'form';
    if (layoutBox) layoutBox.classList.toggle('is-single', s === 'done');
  }
  function showForm() { stage('form'); }
  $('#to-checkout').addEventListener('click', function () {
    if (!cart.length) return;
    // если в форме остались имена — предложим добавить
    var n = current();
    if (n.names.length && !form.hidden) { msg('form-msg', 'warn', 'В форме остались невнесённые имена. Нажмите «Добавить записку в список», если их тоже нужно подать.'); }
    stage('checkout');
    checkout.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#back-btn').addEventListener('click', function () { showForm(); form.scrollIntoView({ behavior: 'smooth', block: 'start' }); });

  checkout.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!cart.length) { showForm(); return; }
    if (!$('#c-consent').checked) { msg('checkout-msg', 'err', 'Отметьте согласие на обработку данных.'); return; }
    var btn = $('#send-btn'); btn.disabled = true; $('span', btn).textContent = 'Отправляем…';
    var payload = { notes: cart, contact: { name: $('#c-name').value.trim(), contact: $('#c-contact').value.trim() }, comment: $('#c-comment').value.trim(), consent: true };
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    (window.HRAM_REVIEW ? Promise.reject(new Error('Это копия сайта для проверки: здесь записки не отправляются.')) : fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined }))
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Сервер ответил с ошибкой ' + r.status }; }); })
      .then(function (res) {
        clearTimeout(timer);
        if (!res || !res.ok) throw new Error(res && res.error || 'Не удалось сохранить записки');
        showDone(res.number, cart.slice());
        cart = []; save(); renderCart();
      })
      .catch(function (err) {
        clearTimeout(timer);
        var offline = location.protocol === 'file:' || err.name === 'AbortError' || err instanceof TypeError;
        msg('checkout-msg', 'err', offline ? 'Нет связи с сервером храма — записки не отправлены и сохранены в этом браузере. Попробуйте ещё раз чуть позже или подайте записку через <a href="https://t.me/hramfili_bot" target="_blank" rel="noopener">Telegram-бот храма</a>.' : esc(err.message));
      })
      .then(function () { btn.disabled = false; $('span', btn).textContent = 'Подать записки'; });
  });

  function paperHtml(n) {
    var k = kindInfo(n.type, n.kind);
    return '<div class="paper' + (n.type === 'upokoenie' ? ' paper--u' : '') + '">' + crossSvg() + '<p class="paper__title">' + TYPES[n.type] + '</p><p class="paper__kind">' + esc(k.t) + '</p><ul class="paper__names">' +
      n.names.map(function (x) { return '<li>' + esc(nameStr(x)) + '</li>'; }).join('') + '</ul><p class="paper__foot">' + esc(CHURCH[n.church] || '') + ' · ' + esc(fmtDate(n.date)) + '</p></div>';
  }
  function showDone(number, list) {
    stage('done');
    $('#done-num').textContent = number || '—';
    $('#done-list').innerHTML = list.map(paperHtml).join('');
    $('#c-comment').value = ''; $('#c-consent').checked = false; msg('checkout-msg');
    donePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('#new-note').addEventListener('click', function () { showForm(); resetNames(); msg('form-msg'); form.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('#print-notes').addEventListener('click', function () { window.print(); });

  update(); renderCart();
})();
