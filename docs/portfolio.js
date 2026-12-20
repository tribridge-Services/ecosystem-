/* Loaded only by the portfolio website (through server.js and ECOSYSTEM_URL).
   1. Adds a project card for every ecosystem project marked for the portfolio that is not on the page yet.
   2. Adds a "Milestones" section after the projects, drawn from the ecosystem. */
(function () {
  'use strict';
  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/[?#].*$/, '').replace(/\/[^\/]*$/, '') : '';
  if (!BASE) return;
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var txt = function (s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; };
  var url = function (u) { return /^https?:\/\//i.test(u || '') ? u : ''; };
  var json = function (p) { return fetch(BASE + p).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); }); };

  function addCards(apps) {
    var grid = document.getElementById('pg');
    if (!grid) return;
    var have = {};
    (window.PROJECTS || []).forEach(function (p) { have[norm(p.name)] = 1; });
    grid.querySelectorAll('h3').forEach(function (h) { have[norm(h.textContent)] = 1; });
    var hues = [330, 225, 342, 310, 250, 322, 236], n = grid.children.length;
    apps.forEach(function (a) {
      if (a.portfolio === false || have[norm(a.name)] || have[norm(a.slug)]) return;
      var link = url(a.link), icon = url(a.icon);
      var tag = link ? 'a' : 'article';
      var el = document.createElement(tag);
      el.className = 'card pc rv in';
      if (link) { el.href = link; el.target = '_blank'; el.rel = 'noopener'; }
      el.innerHTML =
        '<div class="cv" style="--h:' + hues[n++ % 7] + '">' + (icon ? '<img class="big" src="' + txt(icon) + '" alt="">' : '<span class="ph">' + txt(a.name.charAt(0)) + '</span>') +
        (a.status ? '<span class="st">' + txt(a.status) + '</span>' : '') + '</div>' +
        '<div class="bd"><span class="kind">' + txt(a.kind || 'Project') + '</span><h3>' + (icon ? '<img class="lg" src="' + txt(icon) + '" alt="">' : '') + txt(a.name) + '</h3>' +
        '<p>' + txt(a.text) + '</p>' +
        (a.tags && a.tags.length ? '<div class="tags">' + a.tags.map(function (t) { return '<span>' + txt(t) + '</span>'; }).join('') + '</div>' : '') +
        (link ? '<span class="go">' + txt(a.cta || 'Open project') + ' &rarr;</span>' : '') + '</div>';
      grid.appendChild(el);
    });
  }

  function addJourney(ms) {
    if (document.getElementById('journey')) return;
    var items = (ms || []).filter(function (m) { return m.portfolio !== false; });
    var projects = document.getElementById('projects');
    if (!items.length || !projects) return;
    var s = document.createElement('section');
    s.id = 'journey';
    s.innerHTML = '<div class="w"><span class="eyebrow">Journey</span><h2>My <span>milestones</span></h2><p class="sub">Every project I add to the TriBridge ecosystem lands here by itself.</p>' +
      '<tribridge-ecosystem mode="timeline" theme="dark" portfolio-only style="--tb-bg:#050508;--tb-card:#0d0d15;--tb-line:rgba(255,255,255,.12);--tb-fg:#f6f6fb;--tb-mute:#a3a3bb;--tb-accent:#ff3d9a;--tb-gold:#e3bb62"></tribridge-ecosystem></div>';
    projects.parentNode.insertBefore(s, projects.nextSibling);
    if (!window.customElements || !customElements.get('tribridge-ecosystem')) {
      var sc = document.createElement('script');
      sc.src = BASE + '/tribridge-ecosystem.js';
      document.head.appendChild(sc);
    }
  }

  function run() {
    json('/apps.json').then(function (d) { addCards(d.apps || []); }).catch(function () {});
    json('/milestones.json').then(function (d) { addJourney(d.milestones || []); }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
