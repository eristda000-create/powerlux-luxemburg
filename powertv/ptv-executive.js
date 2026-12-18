(() => {
  'use strict';

  const EVENT_START = '2026-09-12T11:45:00Z';
  const OFFICIAL_CHANNEL = 'UC3Dw8OYsWmZqrM1qBBZUMhQ';
  const RYAN_CHANNEL = 'UCIEjGMfXbN4LFYSnV8qSgAQ';
  const VOA_CHANNEL = 'UCAH2krcji9uc3gYSqa33Zyw';
  const LEGACY_ASSET_CDN = 'https://cdn.jsdelivr.net/gh/eristda000-create/powerlux-luxemburg@8ca1846d78ea697c17b5f9d5f04ef13085c7a288/powertv/';
  const LEGACY_MEDIA = /^(?:\/?)(associate-[^/?#]+\.(?:png|jpe?g)|powertv-logo\.jpg)$/i;

  function patchLegacyAssets() {
    document.querySelectorAll('img[src]').forEach((img) => {
      const raw = (img.getAttribute('src') || '').trim();
      const match = raw.match(LEGACY_MEDIA);
      if (match) img.setAttribute('src', LEGACY_ASSET_CDN + match[1]);
    });
    document.querySelectorAll('source[srcset],img[srcset]').forEach((node) => {
      const raw = (node.getAttribute('srcset') || '').trim();
      if (!raw) return;
      const rewritten = raw.split(',').map((candidate) => {
        const parts = candidate.trim().split(/\s+/);
        const match = (parts[0] || '').match(LEGACY_MEDIA);
        if (match) parts[0] = LEGACY_ASSET_CDN + match[1];
        return parts.join(' ');
      }).join(', ');
      if (rewritten !== raw) node.setAttribute('srcset', rewritten);
    });
  }

  function localStart() {
    try {
      return new Intl.DateTimeFormat(undefined, {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(new Date(EVENT_START));
    } catch (_) {
      return '12 Sep · 11:45 UTC';
    }
  }

  // A schedule alone cannot verify a broadcast. Fail closed at the start time.
  function eventMode(now = Date.now()) {
    const start = Date.parse(EVENT_START);
    return Number.isFinite(start) && Number.isFinite(now) && now < start ? 'upcoming' : 'archive';
  }

  function countdownLabel(now = Date.now()) {
    if (eventMode(now) !== 'upcoming') return 'ARCHIVE';
    const totalMinutes = Math.floor((Date.parse(EVENT_START) - now) / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours > 24 ? Math.floor(hours / 24) + 'd ' + hours % 24 + 'h' : hours + 'h ' + minutes + 'm';
  }

  function build(mode = eventMode()) {
    const root = document.createElement('section');
    root.id = 'ptv-command-center';
    root.dataset.ptvMode = mode;
    root.setAttribute('aria-label', 'PowerTV East vs West 26 ' + mode);
    const archive = mode === 'archive';
    root.innerHTML = `
      <div class="ptv-shell">
        <section class="ptv-section">
          <div class="ptv-section-kicker">${archive ? 'Event archive' : 'Scheduled event'}</div>
          <div class="ptv-title-row">
            <h2 class="ptv-section-title">East vs West 26</h2>
            <b class="ptv-countdown" ${archive ? '' : 'data-ptv-countdown'}>${archive ? 'ARCHIVE' : countdownLabel()}</b>
          </div>
          <p>${archive ? 'Scheduled for 12 September 2026. Browse official sources. No current live broadcast is confirmed here.' : 'Scheduled for ' + localStart() + '. Check official sources for broadcast availability.'}</p>
          <div class="ptv-rail">
            <a class="ptv-card official" href="https://www.youtube.com/channel/${OFFICIAL_CHANNEL}/videos" target="_blank" rel="noopener noreferrer"><span class="ptv-card-label">Official channel</span><h3>Videos &amp; replays</h3><span class="ptv-card-cta">Browse</span></a>
            <a class="ptv-card" href="https://www.youtube.com/channel/${OFFICIAL_CHANNEL}/streams" target="_blank" rel="noopener noreferrer"><span class="ptv-card-label">Official channel</span><h3>Streams</h3><span class="ptv-card-cta">Check availability</span></a>
            <a class="ptv-card" href="https://evwsports.com/" target="_blank" rel="noopener noreferrer"><span class="ptv-card-label">Rights holder</span><h3>East vs West</h3><span class="ptv-card-cta">Official information</span></a>
            <a class="ptv-card" href="https://www.youtube.com/channel/${RYAN_CHANNEL}/videos" target="_blank" rel="noopener noreferrer"><span class="ptv-card-label">Independent commentary</span><h3>Ryan Bowen</h3><span class="ptv-card-cta">Browse</span></a>
            <a class="ptv-card" href="https://www.youtube.com/channel/${VOA_CHANNEL}/videos" target="_blank" rel="noopener noreferrer"><span class="ptv-card-label">Independent analysis</span><h3>Voice of AW</h3><span class="ptv-card-cta">Browse</span></a>
          </div>
        </section>
      </div>`;
    return root;
  }

  function findNavAnchor() {
    const candidates = Array.from(document.querySelectorAll('nav,header,div'));
    for (const el of candidates) {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.includes('Entdecken') && text.includes('Live & Events') && text.includes('Sportarten')) return el.closest('nav') || el;
    }
    const logo = Array.from(document.images).find(img => (img.alt || '').toLowerCase().includes('powertv'));
    return logo ? (logo.closest('header') || logo.parentElement?.parentElement) : null;
  }

  function findLegacyReplaySection() {
    const nodes = Array.from(document.querySelectorAll('h1,h2,h3,div,span'));
    const heading = nodes.find(el => (el.textContent || '').trim() === 'Sportvideos & Wettkämpfe');
    if (!heading) return null;
    const semanticSection = heading.closest('section');
    if (semanticSection) return semanticSection;
    let node = heading;
    while (node.parentElement && node.parentElement !== document.body) {
      if (node.parentElement.tagName === 'MAIN') return node;
      node = node.parentElement;
    }
    return heading.parentElement?.parentElement?.parentElement || heading.parentElement;
  }

  function ensureMounted() {
    document.querySelectorAll('.evw-sticky-link').forEach(el => el.remove());
    patchLegacyAssets();

    const mode = eventMode();
    const replaySection = findLegacyReplaySection();
    if (replaySection) replaySection.classList.toggle('ptv-legacy-replay', mode === 'upcoming');

    let root = document.getElementById('ptv-command-center');
    if (!root || root.dataset.ptvMode !== mode) {
      const replacement = build(mode);
      if (root) root.replaceWith(replacement);
      root = replacement;
    }

    if (replaySection && replaySection.parentElement) {
      // An old event must never displace the real catalogue's selected content.
      const adjacent = mode === 'archive' ? replaySection.nextElementSibling : replaySection.previousElementSibling;
      if (adjacent !== root) {
        try { replaySection.insertAdjacentElement(mode === 'archive' ? 'afterend' : 'beforebegin', root); } catch (_) {}
      }
    } else {
      const anchor = findNavAnchor();
      if (!anchor || !anchor.parentElement) return;
      if (anchor.nextElementSibling !== root) {
        try { anchor.insertAdjacentElement('afterend', root); } catch (_) {}
      }
    }
    patchLegacyAssets();
  }

  function tick() {
    const label = countdownLabel();
    document.querySelectorAll('[data-ptv-countdown]').forEach(el => {
      if (el.textContent !== label) el.textContent = label;
    });
  }

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; ensureMounted(); tick(); });
  };

  schedule();
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src','srcset'] });
  setInterval(() => {
    const root = document.getElementById('ptv-command-center');
    if (root && root.dataset.ptvMode !== eventMode()) ensureMounted();
    tick();
  }, 1200);
})();