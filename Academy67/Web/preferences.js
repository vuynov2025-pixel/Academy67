(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'academy67_preferences_v1';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const defaults = Object.freeze({ quiet: false, motion: true, effects: true, typing: true, intro: true, large: false });
  let state = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
    for (const name of Object.keys(defaults)) if (typeof saved[name] === 'boolean') state[name] = saved[name];
  } catch (_) {}

  const motion = () => !state.quiet && state.motion && !reduce.matches;
  const effects = () => !state.quiet && state.effects;
  let activeTyping = null;
  let lastHeading = '';
  let queued = false;

  function finishTyping() {
    if (!activeTyping) return;
    const { frame, source, visual, heading } = activeTyping;
    activeTyping = null;
    cancelAnimationFrame(frame);
    visual.remove();
    heading.classList.remove('type-active');
    if (source.isConnected) source.replaceWith(...source.childNodes);
  }
  function apply() {
    root.dataset.a67Motion = motion() ? 'on' : 'off';
    root.dataset.a67Effects = effects() ? 'on' : 'off';
    root.dataset.a67Large = state.large ? 'on' : 'off';
    if (!motion() || !state.typing) finishTyping();
    if (!motion() || !effects()) document.querySelector('.login-reaction')?.remove();
    updateDialog(document.querySelector('[data-preferences]'));
  }
  function set(name, value) {
    if (!Object.hasOwn(defaults, name) || typeof value !== 'boolean') return;
    state[name] = value;
    persist();
  }
  function persist() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
    apply();
  }
  function updateDialog(form) {
    if (!form) return;
    for (const field of form.querySelectorAll('[data-pref]')) {
      const name = field.dataset.pref;
      field.checked = state[name];
      field.disabled = (state.quiet && ['motion','effects','typing','intro'].includes(name)) ||
        (['typing','intro'].includes(name) && (!state.motion || reduce.matches)) ||
        (name === 'motion' && reduce.matches);
    }
    const note = form.querySelector('[data-pref-note]');
    note.hidden = !reduce.matches;
  }
  function updateTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('academy67_theme', next); } catch (_) {}
    const label = next === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
    document.querySelectorAll('[data-act="theme-toggle"]').forEach((el) => {
      el.setAttribute('aria-label', label);
      el.title = label;
      el.innerHTML = icon(next === 'dark' ? 'sun' : 'moon');
    });
    const themeSelect = document.getElementById('prefsTheme');
    if (themeSelect) themeSelect.value = next;
  }
  function row(name, title, detail) {
    return '<label class="pref-row"><span><strong>' + title + '</strong><small>' + detail + '</small></span>' +
      '<input type="checkbox" class="pref-toggle" role="switch" aria-label="' + title + '" data-pref="' + name + '"></label>';
  }
  function open() {
    openModal({
      title: 'Настройки',
      sub: 'Изменения применяются сразу и сохраняются в этом браузере.',
      body: '<div class="preferences" data-preferences>' +
        '<div class="pref-note notice" data-pref-note hidden>В системе включено уменьшение движения. Печать, видео заставки и переходы не воспроизводятся.</div>' +
        '<div class="pref-main">' + row('quiet','Выключить всё движение и эффекты','Один переключатель для анимаций, эффектов и заставки.') + '</div>' +
        '<div class="pref-group">' +
          row('motion','Анимации','Переходы между экранами и плавное изменение рисунка на доске.') +
          row('effects','Декоративные эффекты','Блики, частицы и реакции при входе.') +
          row('typing','Печать заголовков','Буквы появляются по очереди.') +
          row('intro','Видео при открытии','Вступительная заставка перед входом.') +
        '</div><div class="pref-group">' +
          '<label class="pref-row" for="prefsTheme"><span><strong>Тема</strong><small>Светлая или тёмная.</small></span><select id="prefsTheme" class="select"><option value="light">Светлая</option><option value="dark">Тёмная</option></select></label>' +
          row('large','Крупный текст','Увеличивает основной текст, подписи и элементы форм.') +
        '</div></div>',
      foot: '<button class="btn btn-ghost" data-act="prefs-reset">Сбросить</button><button class="btn btn-primary" data-act="modal-close">Готово</button>',
    });
    const form = document.querySelector('[data-preferences]');
    form.querySelector('#prefsTheme').value = root.dataset.theme || 'light';
    updateDialog(form);
    form.addEventListener('change', (event) => {
      if (event.target.dataset.pref) set(event.target.dataset.pref, event.target.checked);
      else if (event.target.id === 'prefsTheme') updateTheme(event.target.value);
    });
  }
  function reset() {
    state = { ...defaults };
    updateTheme('light');
    persist();
  }

  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ru', { granularity: 'grapheme' }) : null;
  function characters(text) {
    return segmenter ? [...segmenter.segment(text)].map((entry) => entry.segment) : Array.from(text);
  }
  function typeHeading(heading) {
    const source = document.createElement('span');
    source.className = 'type-source';
    source.append(...heading.childNodes);
    const visual = source.cloneNode(true);
    visual.className = 'type-visual';
    visual.setAttribute('aria-hidden', 'true');
    const walker = document.createTreeWalker(visual, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const marks = [];
    for (const text of nodes) {
      const split = document.createDocumentFragment();
      // Keep words intact so line breaks match the full, stationary heading.
      for (const piece of text.data.split(/(\s+)/u)) {
        if (!piece || /^\s+$/u.test(piece)) {
          split.append(piece);
          continue;
        }
        const word = document.createElement('span');
        word.className = 'type-word';
        for (const letter of characters(piece)) {
          const bit = document.createElement('span');
          bit.className = 'type-bit';
          bit.textContent = letter;
          word.append(bit);
          marks.push(bit);
        }
        split.append(word);
      }
      text.replaceWith(split);
    }
    if (marks.length < 2) { heading.append(...source.childNodes); return; }
    heading.append(source, visual);
    heading.classList.add('type-active');
    const begin = performance.now() + 105;
    const interval = Math.min(42, 1050 / marks.length);
    let shown = 0;
    function frame(now) {
      if (!heading.isConnected || !motion() || !state.typing) { finishTyping(); return; }
      const total = Math.min(marks.length, Math.max(0, Math.floor((now - begin) / interval) + 1));
      if (total > shown) {
        if (shown) marks[shown - 1].classList.remove('type-caret');
        while (shown < total) marks[shown++].classList.add('type-shown');
        marks[shown - 1].classList.add('type-caret');
      }
      if (now > begin + marks.length * interval + 340) { finishTyping(); return; }
      activeTyping.frame = requestAnimationFrame(frame);
    }
    activeTyping = { heading, source, visual, frame: requestAnimationFrame(frame) };
  }
  function findHeading() {
    if (activeTyping && !activeTyping.heading.isConnected) finishTyping();
    if (!motion() || !state.typing || root.classList.contains('intro-active') || activeTyping) return;
    const hero = document.querySelector('.auth-quote');
    const heading = hero && hero.getClientRects().length ? hero :
      document.querySelector('.auth-card h1, .view-dashboard > .page-head .page-title');
    if (!heading || !heading.textContent.trim()) { lastHeading = ''; return; }
    if (heading.textContent.trim() === lastHeading) return;
    lastHeading = heading.textContent.trim();
    typeHeading(heading);
  }
  function queueHeading() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; findHeading(); });
  }

  apply();
  reduce.addEventListener('change', () => { apply(); queueHeading(); });
  document.addEventListener('DOMContentLoaded', () => {
    const app = document.getElementById('app');
    if (app) new MutationObserver(queueHeading).observe(app, { childList: true, subtree: true });
    new MutationObserver(queueHeading).observe(root, { attributes: true, attributeFilter: ['class'] });
    queueHeading();
  }, { once: true });
  window.a67Prefs = { motion, effects, intro: () => motion() && state.intro, open, reset, updateTheme };
})();
