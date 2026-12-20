/* TriBridge ecosystem widget. One file, no packages.
   <tribridge-ecosystem mode="launcher|card|grid|timeline" current="slug"></tribridge-ecosystem>
   <tribridge-signin-button></tribridge-signin-button>   fires a "tribridge-signin" event on tap
   Optional attributes: theme="light|dark" (default follows the device), heading="...", limit="6",
   portfolio-only (timeline: only items marked for the portfolio), position="left" (launcher), compact (launcher). */
(function () {
  'use strict';
  if (window.customElements && customElements.get('tribridge-ecosystem')) return;

  var me = document.currentScript || document.querySelector('script[src*="tribridge-ecosystem.js"]');
  var BASE = me && me.src ? me.src.replace(/[?#].*$/, '').replace(/\/[^\/]*$/, '') : '';
  var dataCache = {};

  function getJSON(url) {
    if (!dataCache[url]) {
      dataCache[url] = fetch(url).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).catch(function (e) { delete dataCache[url]; throw e; });
    }
    return dataCache[url];
  }

  var CSS = '\
:host{--tb-bg:#fbf8f2;--tb-card:#ffffff;--tb-fg:#1c2b2a;--tb-mute:#55696a;--tb-line:#e5dfd2;--tb-accent:#2f7f7b;--tb-accent-fg:#ffffff;--tb-gold:#b88a3e;--tb-shadow:0 10px 40px rgba(20,40,38,.18);\
display:block;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--tb-fg);box-sizing:border-box}\
:host([theme=dark]){--tb-bg:#142120;--tb-card:#1b2d2b;--tb-fg:#eef3f1;--tb-mute:#9db3b0;--tb-line:#27403e;--tb-accent:#5fb3ae;--tb-accent-fg:#0d1a19;--tb-gold:#d9b06a;--tb-shadow:0 10px 40px rgba(0,0,0,.5)}\
@media (prefers-color-scheme:dark){:host(:not([theme=light])){--tb-bg:#142120;--tb-card:#1b2d2b;--tb-fg:#eef3f1;--tb-mute:#9db3b0;--tb-line:#27403e;--tb-accent:#5fb3ae;--tb-accent-fg:#0d1a19;--tb-gold:#d9b06a;--tb-shadow:0 10px 40px rgba(0,0,0,.5)}}\
*{box-sizing:border-box}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;cursor:pointer}\
:focus-visible{outline:2px solid var(--tb-accent);outline-offset:2px}\
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;background:var(--tb-accent);color:var(--tb-accent-fg);font-weight:600;border:0}\
.btn.ghost{background:transparent;color:var(--tb-fg);border:1px solid var(--tb-line)}\
.mark{width:36px;height:auto;flex:none}\
.ic{width:44px;height:44px;border-radius:11px;flex:none;object-fit:cover;background:var(--tb-line)}\
h2{margin:0;font-size:17px;line-height:1.25}p{margin:0}.sub{color:var(--tb-mute);font-size:14px}\
.card{background:var(--tb-card);border:1px solid var(--tb-line);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px}\
.head{display:flex;gap:12px;align-items:center}\
.icons{display:flex;flex-wrap:wrap;gap:10px}.icons .ic{width:40px;height:40px;border-radius:10px}.more{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:10px;border:1px solid var(--tb-line);color:var(--tb-mute);font-size:13px}\
.row{display:flex;gap:8px;flex-wrap:wrap}\
.grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}\
.tile{display:flex;flex-direction:column;gap:8px;align-items:flex-start;background:var(--tb-card);border:1px solid var(--tb-line);border-radius:16px;padding:14px;min-height:44px}\
.tile b{font-size:15px}.tile span{color:var(--tb-mute);font-size:13px}\
.list{display:flex;flex-direction:column}.item{display:flex;gap:12px;align-items:center;padding:10px 4px;min-height:56px;border-bottom:1px solid var(--tb-line)}.item:last-child{border-bottom:0}\
.item div{min-width:0}.item b{display:block;font-size:15px}.item span{display:block;color:var(--tb-mute);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\
.fab{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom,0px));right:16px;z-index:2147483000;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px 0 14px;border-radius:999px;border:1px solid var(--tb-line);background:var(--tb-card);color:var(--tb-fg);box-shadow:var(--tb-shadow);font-weight:600;font-size:14px}\
:host([position=left]) .fab{right:auto;left:16px}:host([compact]) .fab .lbl{display:none}:host([compact]) .fab{padding:0 14px}\
.dots{width:18px;height:18px;display:grid;grid-template-columns:repeat(3,1fr);gap:3px}.dots i{background:var(--tb-accent);border-radius:50%}\
.scrim{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.4);opacity:0;pointer-events:none;transition:opacity .2s}.scrim.on{opacity:1;pointer-events:auto}\
.sheet{position:fixed;z-index:2147483002;left:0;right:0;bottom:0;max-height:84vh;overflow:auto;background:var(--tb-bg);border-radius:22px 22px 0 0;padding:10px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:var(--tb-shadow);transform:translateY(105%);transition:transform .25s ease;visibility:hidden}\
.sheet.on{transform:none;visibility:visible}\
.grab{width:40px;height:4px;border-radius:4px;background:var(--tb-line);margin:0 auto 10px}\
.sheet .top{display:flex;align-items:center;gap:12px;margin-bottom:6px}.sheet .top h2{flex:1}\
.x{width:44px;height:44px;border-radius:50%;border:0;background:transparent;font-size:22px;color:var(--tb-mute)}\
.sheet .row{margin-top:12px}\
@media (min-width:640px){.sheet{left:auto;right:16px;bottom:76px;width:380px;border-radius:22px;transform:translateY(12px);opacity:0}:host([position=left]) .sheet{right:auto;left:16px}.sheet.on{transform:none;opacity:1}.sheet{transition:transform .2s ease,opacity .2s ease}.grab{display:none}}\
@media (prefers-reduced-motion:reduce){.sheet,.scrim{transition:none}}\
.tl{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid var(--tb-line)}\
.tl li{position:relative;padding:0 0 20px 18px}.tl li::before{content:"";position:absolute;left:-26px;top:5px;width:12px;height:12px;border-radius:50%;background:var(--tb-accent);border:2px solid var(--tb-bg)}\
.tl time{font-size:13px;font-weight:600;color:var(--tb-gold)}.tl .t{display:flex;gap:10px;align-items:center;margin:4px 0}.tl .t .ic{width:32px;height:32px;border-radius:8px}.tl .t b{font-size:16px}.tl p{color:var(--tb-mute);font-size:14.5px}\
.note{color:var(--tb-mute);font-size:14px}\
.si{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:0 20px;border-radius:12px;border:1px solid var(--tb-line);background:var(--tb-card);color:var(--tb-fg);font-weight:600;font-size:15px;width:100%}\
.si img{width:26px;height:auto}\
';

  function esc(s) { return String(s == null ? '' : s); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function safeUrl(u, fallback) { return /^https?:\/\//i.test(u || '') ? u : fallback; }
  function monthYear(d) {
    var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(String(d).slice(5, 7)) - 1];
    return (m || '') + ' ' + String(d).slice(0, 4);
  }
  function icon(app) {
    var i = el('img', { class: 'ic', alt: '', loading: 'lazy', src: safeUrl(app.icon, '') });
    i.addEventListener('error', function () { i.style.visibility = 'hidden'; });
    return i;
  }
  function link(app, kids, cls) {
    return el('a', { class: cls || '', href: safeUrl(app.link, app.hub || BASE + '/'), target: '_blank', rel: 'noopener', 'aria-label': app.name }, kids);
  }
  function markImg() {
    var i = el('img', { class: 'mark', alt: '', src: BASE + '/brand/tribridge-mark.png' });
    i.addEventListener('error', function () { i.remove(); });
    return i;
  }

  function TriBridgeEcosystem() { return Reflect.construct(HTMLElement, [], TriBridgeEcosystem); }
  TriBridgeEcosystem.prototype = Object.create(HTMLElement.prototype);
  TriBridgeEcosystem.prototype.constructor = TriBridgeEcosystem;
  Object.setPrototypeOf(TriBridgeEcosystem, HTMLElement);
  TriBridgeEcosystem.observedAttributes = ['mode', 'current', 'theme', 'heading', 'limit', 'portfolio-only', 'src'];

  TriBridgeEcosystem.prototype.connectedCallback = function () {
    if (!this._root) { this._root = this.attachShadow({ mode: 'open' }); }
    this._render();
  };
  TriBridgeEcosystem.prototype.disconnectedCallback = function () {
    if (this._onKey) document.removeEventListener('keydown', this._onKey);
  };
  TriBridgeEcosystem.prototype.attributeChangedCallback = function () { if (this._root) this._render(); };

  TriBridgeEcosystem.prototype._render = function () {
    var self = this, root = this._root, mode = this.getAttribute('mode') || 'launcher';
    var seq = this._seq = (this._seq || 0) + 1;
    root.innerHTML = '';
    root.appendChild(el('style', { text: CSS }));
    var host = el('div');
    root.appendChild(host);
    var src = this.getAttribute('src');
    var current = this.getAttribute('current') || '';
    var limit = Number(this.getAttribute('limit')) || 0;
    var hubUrl = BASE + '/', accountUrl = BASE + '/account/';
    var wantTimeline = mode === 'timeline';
    var url = src || (BASE + (wantTimeline ? '/milestones.json' : '/apps.json'));

    if (mode === 'launcher') this._launcherShell(host, hubUrl, accountUrl);
    else if (wantTimeline) host.appendChild(el('p', { class: 'note', text: 'Loading...' }));

    getJSON(url).then(function (d) {
      if (seq !== self._seq) return;
      if (mode !== 'launcher') host.innerHTML = '';
      if (wantTimeline) {
        var ms = (d.milestones || []).filter(function (m) { return !self.hasAttribute('portfolio-only') || m.portfolio !== false; });
        if (limit) ms = ms.slice(0, limit);
        var ol = el('ol', { class: 'tl' });
        ms.forEach(function (m) {
          var t = el('div', { class: 't' }, [icon(m), el('a', { href: safeUrl(m.link, hubUrl), target: '_blank', rel: 'noopener' }, [el('b', { text: m.title })])]);
          ol.appendChild(el('li', null, [el('time', { text: monthYear(m.date) }), t, el('p', { text: esc(m.text || m.kind) })]));
        });
        host.appendChild(ms.length ? ol : el('p', { class: 'note', text: 'No milestones yet.' }));
        return;
      }
      var apps = (d.apps || []).filter(function (a) { return a.slug !== current; });
      if (limit) apps = apps.slice(0, limit);
      if (mode === 'grid') {
        var h = self.getAttribute('heading');
        if (h) host.appendChild(el('h2', { text: h, style: 'margin-bottom:10px' }));
        var g = el('div', { class: 'grid' });
        apps.forEach(function (a) { g.appendChild(link(a, [icon(a), el('b', { text: a.name }), el('span', { text: a.kind })], 'tile')); });
        host.appendChild(g);
      } else if (mode === 'card') {
        var icons = el('div', { class: 'icons' });
        apps.slice(0, 6).forEach(function (a) { icons.appendChild(link(a, [icon(a)])); });
        if (apps.length > 6) icons.appendChild(el('span', { class: 'more', text: '+' + (apps.length - 6) }));
        host.appendChild(el('section', { class: 'card' }, [
          el('div', { class: 'head' }, [markImg(), el('div', null, [el('h2', { text: self.getAttribute('heading') || 'Get more from the TriBridge ecosystem' }), el('p', { class: 'sub', text: 'One account works across our apps and tools.' })])]),
          icons,
          el('div', { class: 'row' }, [el('a', { class: 'btn', href: hubUrl, target: '_blank', rel: 'noopener', text: 'Know more' }), el('a', { class: 'btn ghost', href: accountUrl, target: '_blank', rel: 'noopener', text: 'TriBridge account' })])
        ]));
      } else {
        var list = self._list;
        if (list) {
          list.innerHTML = '';
          apps.forEach(function (a) {
            list.appendChild(link(a, [icon(a), el('div', null, [el('b', { text: a.name }), el('span', { text: a.kind + (a.status ? ' - ' + a.status : '') })])], 'item'));
          });
        }
      }
    }).catch(function () {
      if (seq !== self._seq) return;
      if (mode === 'launcher') { if (self._list) { self._list.innerHTML = ''; self._list.appendChild(el('p', { class: 'note', text: 'Could not load the list. Tap "See all apps".' })); } return; }
      host.innerHTML = '';
      host.appendChild(el('p', { class: 'note' }, ['Could not load the TriBridge list. ', el('a', { href: hubUrl, target: '_blank', rel: 'noopener', style: 'text-decoration:underline', text: 'Open the TriBridge hub' })]));
    });
  };

  TriBridgeEcosystem.prototype._launcherShell = function (host, hubUrl, accountUrl) {
    var self = this;
    var dots = el('span', { class: 'dots', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function () { return el('i'); }));
    var fab = el('button', { class: 'fab', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': 'More from TriBridge' }, [dots, el('span', { class: 'lbl', text: 'TriBridge' })]);
    var scrim = el('div', { class: 'scrim' });
    var list = el('div', { class: 'list' }, [el('p', { class: 'note', text: 'Loading...' })]);
    this._list = list;
    var close = el('button', { class: 'x', type: 'button', 'aria-label': 'Close', text: String.fromCharCode(215) });
    var sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'More from TriBridge' }, [
      el('div', { class: 'grab' }),
      el('div', { class: 'top' }, [markImg(), el('h2', { text: 'More from TriBridge' }), close]),
      el('p', { class: 'sub', text: 'Get more from our ecosystem. One TriBridge account works across these apps and tools.' }),
      list,
      el('div', { class: 'row' }, [el('a', { class: 'btn', href: hubUrl, target: '_blank', rel: 'noopener', text: 'Know more' }), el('a', { class: 'btn ghost', href: accountUrl, target: '_blank', rel: 'noopener', text: 'TriBridge account' })])
    ]);
    function setOpen(o) {
      sheet.classList.toggle('on', o); scrim.classList.toggle('on', o);
      fab.setAttribute('aria-expanded', o ? 'true' : 'false');
      if (o) close.focus(); else fab.focus();
    }
    fab.addEventListener('click', function () { setOpen(!sheet.classList.contains('on')); });
    close.addEventListener('click', function () { setOpen(false); });
    scrim.addEventListener('click', function () { setOpen(false); });
    if (this._onKey) document.removeEventListener('keydown', this._onKey);
    this._onKey = function (e) { if (e.key === 'Escape' && sheet.classList.contains('on')) setOpen(false); };
    document.addEventListener('keydown', this._onKey);
    host.appendChild(fab); host.appendChild(scrim); host.appendChild(sheet);
  };

  customElements.define('tribridge-ecosystem', TriBridgeEcosystem);

  /* ---------- Continue with TriBridge button ---------- */
  function SignIn() { return Reflect.construct(HTMLElement, [], SignIn); }
  SignIn.prototype = Object.create(HTMLElement.prototype);
  SignIn.prototype.constructor = SignIn;
  Object.setPrototypeOf(SignIn, HTMLElement);
  SignIn.observedAttributes = ['label', 'theme'];
  SignIn.prototype.connectedCallback = function () { if (!this._root) this._root = this.attachShadow({ mode: 'open' }); this._render(); };
  SignIn.prototype.attributeChangedCallback = function () { if (this._root) this._render(); };
  SignIn.prototype._render = function () {
    var self = this, root = this._root;
    root.innerHTML = '';
    root.appendChild(el('style', { text: CSS }));
    var b = el('button', { class: 'si', type: 'button' }, [markImg(), el('span', { text: this.getAttribute('label') || 'Continue with TriBridge' })]);
    b.addEventListener('click', function () { self.dispatchEvent(new CustomEvent('tribridge-signin', { bubbles: true, composed: true })); });
    root.appendChild(b);
  };
  customElements.define('tribridge-signin-button', SignIn);
})();
