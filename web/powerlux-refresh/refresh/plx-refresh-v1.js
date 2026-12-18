/* PowerLux UI refresh. Additive enhancement, not a replacement frontend. */
(() => {
  'use strict';
  const MARK = 'plx-refresh-v1';
  const groups = [
    ['discover', ['home', 'radar', 'talents', 'clubs']],
    ['compete', ['events', 'results', 'rankings']],
    ['editorial', ['news', 'notes', 'powertv']],
    ['network', ['benefits', 'programs', 'partner', 'management']],
    ['account', ['myplx']]
  ];
  const labels = {
    de: ['Entdecken', 'Wettkampf', 'Medien & Wissen', 'Netzwerk', 'Mein Bereich', 'Weitere Module'],
    en: ['Discover', 'Compete', 'Media & knowledge', 'Network', 'My area', 'More modules'],
    fr: ['D\u00e9couvrir', 'Comp\u00e9tition', 'M\u00e9dias & savoir', 'R\u00e9seau', 'Mon espace', 'Autres modules'],
    lb: ['Entdecken', 'Competitioun', 'News & Wessen', 'Netzwierk', 'Mäi Beräich', 'Weider Moduler']
  };
  const byId = id => document.getElementById(id);
  function install() {
    const hub = byId('hub');
    if (!hub || hub.classList.contains(MARK)) return;
    const menu = byId('sideMenu'), content = byId('content');
    const home = byId('panel-home'), globe = byId('globe');
    const toggle = byId('menuToggle'), more = byId('mobileMore');
    if (![menu, content, home, globe, toggle, more].every(el => el && hub.contains(el)) || !content.contains(home)) return;
    const buttons = Array.from(menu.children).filter(el => el.matches('button.nav-btn[data-panel]'));
    const index = new Map(buttons.map(b => [b.dataset.panel, b]));
    if (buttons.length !== index.size || !['home', 'radar', 'news', 'events', 'rankings', 'myplx'].every(k => index.has(k))) return;
    if (!buttons.every(b => { const p = byId('panel-' + b.dataset.panel); return p && content.contains(p) && p.classList.contains('panel'); })) return;
    if (menu.querySelector('[data-plx-refresh-group]')) return;

    const footer = Array.from(menu.children).find(el => el.classList.contains('side-foot')) || null;
    const headings = [];
    const dateBadges = [];
    const used = new Set();
    function addGroup(items, labelIndex) {
      if (!items.length) return;
      const heading = document.createElement('div');
      heading.className = 'plx-refresh-group';
      heading.dataset.plxRefreshGroup = String(labelIndex);
      menu.insertBefore(heading, footer);
      headings.push(heading);
      for (const button of items) {
        menu.insertBefore(button, footer); // Existing node/listeners retained.
        used.add(button);
      }
    }
    groups.forEach(([, keys], i) => {
      addGroup(keys.map(k => index.get(k)).filter(Boolean), i);
      if (i === 2 && !index.has('powertv') && !menu.querySelector('a[href*="powertv"]')) {
        const tvLink = document.createElement('a');
        tvLink.className = 'plx-refresh-link';
        tvLink.href = 'https://powertv-network.netlify.app/#/';
        tvLink.target = '_blank';
        tvLink.rel = 'noopener noreferrer';
        tvLink.textContent = 'PowerTV \u2197';
        menu.insertBefore(tvLink, footer);
      }
    });
    addGroup(buttons.filter(b => !used.has(b)), groups.length);
    // Label only exact, already published event dates. A past date is not
    // proof that an event actually took place or that a result is official.
    const oldDates = [
      { url: 'https://pwf.lu/event/western-european-championships/', date: /16\s*[\u2013-]\s*20\s+September\s+2026/i, end: '2026-09-20T23:59:59+02:00' },
      { url: 'https://pwf.lu/event/national-bench-press-championships-classic-equipped/', date: /29\s+November\s+2026/i, end: '2026-11-29T23:59:59+01:00' }
    ];
    const events = byId('panel-events');
    if (events) for (const card of events.querySelectorAll('article.card')) {
      const links = Array.from(card.querySelectorAll('a[href]')).map(a => a.href);
      const known = oldDates.find(d => links.includes(d.url) && d.date.test(card.textContent));
      if (!known || !(Date.now() > Date.parse(known.end)) || card.querySelector('[data-plx-date-past]')) continue;
      const badge = document.createElement('span');
      badge.className = 'plx-refresh-date';
      badge.dataset.plxDatePast = '';
      card.prepend(badge);
      dateBadges.push(badge);
    }
    const dateLabels = { de: 'Termin vergangen', en: 'Scheduled date passed', fr: 'Date pr\u00e9vue pass\u00e9e', lb: 'Datum eriwwer' };
    function localize() {
      const lang = (document.documentElement.lang || 'de').toLowerCase().split('-')[0];
      const words = labels[lang] || labels.en;
      headings.forEach(h => { const value = words[Number(h.dataset.plxRefreshGroup)]; if (h.textContent !== value) h.textContent = value; });
      dateBadges.forEach(b => { const value = dateLabels[lang] || dateLabels.en; if (b.textContent !== value) b.textContent = value; });
    }
    localize();
    new MutationObserver(localize).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    // Prioritize discovery and the existing Playbook over commercial offers.
    // Never reparent the globe, map mount, reader, form, account or media iframe.
    const business = Array.from(home.children).find(el => el.classList.contains('plx-business-panel'));
    if (business && !business.querySelector('iframe,canvas,form,video,audio,object,embed') && home.querySelector('[data-plx-radar-v2="home"]') && home.lastElementChild !== business) home.appendChild(business);

    const mobile = matchMedia('(max-width: 900px)');
    let lastOpener = toggle;
    const mobileButtons = Array.from(hub.querySelectorAll('.mnav[data-go]'));
    function syncCurrent() {
      for (const el of [...buttons, ...mobileButtons]) {
        if (el.classList.contains('active')) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      }
    }
    function syncMenu() {
      const expanded = mobile.matches && menu.classList.contains('open');
      menu.inert = mobile.matches && !expanded;
      for (const el of [toggle, more]) {
        el.setAttribute('aria-controls', 'sideMenu');
        el.setAttribute('aria-expanded', String(expanded));
      }
    }
    const navObserver = new MutationObserver(syncCurrent);
    [...buttons, ...mobileButtons].forEach(el => navObserver.observe(el, { attributes: true, attributeFilter: ['class'] }));
    new MutationObserver(syncMenu).observe(menu, { attributes: true, attributeFilter: ['class'] });
    if (mobile.addEventListener) mobile.addEventListener('change', syncMenu);
    else mobile.addListener(syncMenu);
    for (const el of [toggle, more]) el.addEventListener('click', () => { lastOpener = el; });
    menu.addEventListener('click', e => {
      const button = e.target.closest('button.nav-btn[data-panel]');
      if (!button || !mobile.matches || !menu.classList.contains('open')) return;
      requestAnimationFrame(() => {
        if (menu.classList.contains('open')) return;
        const panel = byId('panel-' + button.dataset.panel);
        const heading = panel && panel.querySelector('h1,h2');
        if (heading && panel.classList.contains('active')) {
          if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        } else lastOpener.focus({ preventScroll: true });
      });
    }, true);
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented || !mobile.matches || !menu.classList.contains('open')) return;
      // Do not steal Escape from an existing open modal/dialog.
      if (document.querySelector('.modal.open, .plx-playbook-modal.open, dialog[open]')) return;
      e.preventDefault();
      menu.classList.remove('open');
      syncMenu();
      lastOpener.focus({ preventScroll: true });
    });
    const logo = hub.querySelector('.hub-header .logo[role="button"][data-go]');
    if (logo && !logo.matches('button,a[href]')) logo.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); logo.click(); }
    });
    const enter = byId('enterHub');
    if (enter) enter.addEventListener('click', () => requestAnimationFrame(() => {
      if (hub.getAttribute('aria-hidden') === 'true') return;
      const heading = home.querySelector('h1,h2');
      if (heading && home.classList.contains('active')) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }));
    hub.classList.add(MARK);
    document.documentElement.classList.add('plx-refresh-ready');
    syncCurrent(); syncMenu();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
