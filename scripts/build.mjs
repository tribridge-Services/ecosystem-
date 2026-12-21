// Builds the TriBridge ecosystem site into /docs from the manifests in /apps.
// Plain Node, no packages. Run by the GitHub Action; you never run it yourself.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const wr = (p, s) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); };
const errors = [];
const fail = (m) => errors.push(m);

/* ---------- site config ---------- */
let site = {};
try { site = JSON.parse(rd('config/site.json')); } catch (e) { fail('config/site.json is missing or is not valid JSON: ' + e.message); }
const brand = String(site.brand || 'TriBridge').slice(0, 40);
// The Supabase address and publishable key come from GitHub secrets first, then from config/site.json.
const envUrl = String(process.env.TRIBRIDGE_SUPABASE_URL || '').trim();
const envKey = String(process.env.TRIBRIDGE_SUPABASE_KEY || '').trim();
const supabaseUrl = (envUrl || String(site.supabaseUrl || '')).trim().replace(/\/+$/, '');
const supabaseKey = (envKey || String(site.supabaseKey || '')).trim();
const urlFrom = envUrl ? 'The secret TRIBRIDGE_SUPABASE_URL' : 'config/site.json: supabaseUrl';
const keyFrom = envKey ? 'The secret TRIBRIDGE_SUPABASE_KEY' : 'config/site.json: supabaseKey';
const providerId = String(site.providerId || 'tribridge').trim();
const portfolioUrl = String(site.portfolioUrl || '').trim();

if (supabaseUrl && !/^https:\/\/[a-z0-9.-]+$/i.test(supabaseUrl)) fail(urlFrom + ' must look like https://abcdefghijklmnopqrst.supabase.co, with nothing after .supabase.co');
if (supabaseKey) {
  if (/^sb_secret_/i.test(supabaseKey)) fail(keyFrom + ' holds a SECRET key. Use the publishable key (starts with sb_publishable_). Delete that secret and rotate the secret key you pasted in Supabase.');
  if (/^eyJ/.test(supabaseKey)) {
    try {
      const role = JSON.parse(Buffer.from(supabaseKey.split('.')[1], 'base64url').toString('utf8')).role;
      if (role === 'service_role') fail(keyFrom + ' holds the service_role key. Never use it here. Use the anon or publishable key and rotate the one you pasted in Supabase.');
    } catch { /* not a JWT, ignore */ }
  }
}
if (!/^[a-z0-9-]{2,30}$/.test(providerId)) fail('config/site.json: providerId must be lowercase letters, digits and dashes.');

let base = String(site.baseUrl || '').trim().replace(/\/+$/, '');
if (!base) {
  const repo = process.env.GITHUB_REPOSITORY || '';
  if (repo.includes('/')) {
    const [owner, name] = repo.split('/');
    const host = owner.toLowerCase() + '.github.io';
    base = name.toLowerCase() === host ? 'https://' + host : 'https://' + host + '/' + name;
  } else base = process.env.BASE_URL || 'http://localhost:8080';
}

/* ---------- manifests ---------- */
const isHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/* One-time upgrade from the first kit: drop the stand-in logos it drew and show the three apps it hid.
   Safe to run again: it only runs while assets/logos/.upgraded is missing. */
const MARK = 'assets/logos/.upgraded';
if (fs.existsSync(path.join(root, 'assets/logos')) && !fs.existsSync(path.join(root, MARK))) {
  for (const f of ['anchor.svg', 'axon.svg', 'framelocal.svg', 'melomaniac.svg', 'neon-vault.svg', 'novel-studio.svg', 'tribridge-cyber.svg', 'fitpilot.png', 'tribridge-services.png']) {
    fs.rmSync(path.join(root, 'assets/icons', f), { force: true });
  }
  for (const s of ['omni-aura', 'trinews', 'tricards']) {
    const p = path.join(root, 'apps', s + '.json');
    try {
      const j = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (j.listed === false) { delete j.listed; fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n'); }
    } catch { /* file missing or not json: nothing to change */ }
  }
  wr(MARK, 'Logos upgrade applied. Please keep this file.\n');
}

const files = fs.existsSync(path.join(root, 'apps')) ? fs.readdirSync(path.join(root, 'apps')).filter((f) => f.endsWith('.json')).sort() : [];
const apps = [];
const iconExts = ['png', 'webp', 'jpg', 'jpeg', 'svg']; // a picture wins over an svg
const iconDirs = ['assets/icons', 'assets/logos'];      // your own logos first, then the built-in ones
const findIcon = (slug) => { for (const ext of iconExts) for (const d of iconDirs) { const src = path.join(root, d, slug + '.' + ext); if (fs.existsSync(src)) return { src, file: slug + '.' + ext }; } return null; };
fs.rmSync(path.join(root, 'docs/icons'), { recursive: true, force: true });
fs.mkdirSync(path.join(root, 'docs/icons'), { recursive: true });

const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const escXml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const monogram = (slug, name) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="hsl(${hue(slug)} 45% 30%)"/><text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="Arial,Helvetica,sans-serif" font-size="46" font-weight="700" fill="#ffffff">${escXml(name.trim().charAt(0).toUpperCase())}</text></svg>\n`;

for (const f of files) {
  const slug = f.replace(/\.json$/, '');
  let m;
  try { m = JSON.parse(rd('apps/' + f)); } catch (e) { fail(`apps/${f}: not valid JSON (${e.message}). Check for a missing comma or quote.`); continue; }
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) { fail(`apps/${f}: the file name must be lowercase letters, digits and dashes, like my-app.json`); continue; }
  const name = str(m.name, 60), text = str(m.text, 400);
  if (!name) fail(`apps/${f}: "name" is required.`);
  if (!text) fail(`apps/${f}: "text" is required (one or two sentences).`);
  const link = str(m.link, 600);
  if (link && !isHttps(link)) fail(`apps/${f}: "link" must start with https://`);
  const date = str(m.date, 10);
  if (date && !validDate(date)) fail(`apps/${f}: "date" must look like 2026-12-31`);
  const tags = Array.isArray(m.tags) ? m.tags.map((t) => str(t, 24)).filter(Boolean).slice(0, 6) : [];

  let iconFile = '';
  const found = findIcon(slug);
  if (found) { iconFile = found.file; fs.copyFileSync(found.src, path.join(root, 'docs/icons', iconFile)); }
  if (!iconFile) { iconFile = slug + '.svg'; wr('docs/icons/' + iconFile, monogram(slug, name || slug)); }

  apps.push({
    slug, name, kind: str(m.kind, 40) || 'Project', text,
    status: str(m.status, 24), date, link, cta: str(m.cta, 24) || (link ? 'Open' : ''), tags,
    icon: `${base}/icons/${iconFile}`, hub: `${base}/#${slug}`,
    listed: m.listed !== false, portfolio: m.portfolio !== false,
  });
}
if (errors.length) { console.error('\nBuild stopped. Fix these and run again:\n- ' + errors.join('\n- ')); process.exit(1); }

const byDate = (a, b) => (b.date || '').localeCompare(a.date || '') || a.name.localeCompare(b.name);
const listed = apps.filter((a) => a.listed).sort((a, b) => a.name.localeCompare(b.name));
const pub = (a) => ({ slug: a.slug, name: a.name, kind: a.kind, text: a.text, status: a.status, date: a.date, link: a.link, cta: a.cta, tags: a.tags, icon: a.icon, hub: a.hub, portfolio: a.portfolio });
const generated = new Date().toISOString();

wr('docs/apps.json', JSON.stringify({ generated, base, apps: listed.map(pub) }, null, 1) + '\n');
const milestones = listed.filter((a) => a.date).sort(byDate).map((a) => ({ date: a.date, slug: a.slug, title: a.name, kind: a.kind, text: a.text, icon: a.icon, link: a.link || a.hub, portfolio: a.portfolio }));
wr('docs/milestones.json', JSON.stringify({ generated, milestones }, null, 1) + '\n');
wr('docs/config.js', 'window.TRIBRIDGE = ' + JSON.stringify({ brand, base, hub: base + '/', account: base + '/account/', apps: base + '/apps.json', supabaseUrl, supabaseKey, providerId }) + ';\n');
wr('docs/.nojekyll', '');

/* ---------- hub page ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const month = (d) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].at(Number(d.slice(5, 7)) - 1) + ' ' + d.slice(0, 4);
const css = `
:root{--bg:#fbf8f2;--fg:#1c2b2a;--mute:#55696a;--line:#e5dfd2;--card:#ffffff;--accent:#2f7f7b;--accent-fg:#ffffff;--gold:#b88a3e}
@media (prefers-color-scheme:dark){:root{--bg:#142120;--fg:#eef3f1;--mute:#9db3b0;--line:#27403e;--card:#1b2d2b;--accent:#5fb3ae;--accent-fg:#0d1a19;--gold:#d9b06a}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
a{color:inherit}.w{max-width:960px;margin:0 auto;padding:0 16px}
header.top{padding:20px 0 8px}.brandrow{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none}.brand img{width:56px;height:auto}.brand b{font-size:22px;letter-spacing:.2px}.brand span{display:block;color:var(--mute);font-size:13px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;background:var(--accent);color:var(--accent-fg);text-decoration:none;font-weight:600;border:0}
.btn.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}
h1{font-size:clamp(28px,6vw,44px);line-height:1.1;margin:24px 0 8px}.lead{color:var(--mute);max-width:60ch;margin:0 0 16px}
h2{font-size:20px;margin:36px 0 12px}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));align-items:start}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;scroll-margin-top:16px;overflow:hidden;transition:border-color .2s,box-shadow .2s}
.card[open]{border-color:var(--accent)}
.card:target{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 25%,transparent)}
.card summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:48px minmax(0,1fr) 20px;column-gap:12px;row-gap:6px;align-items:center;padding:14px 14px 14px 16px;-webkit-tap-highlight-color:transparent}
.card summary::-webkit-details-marker{display:none}
.card summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:18px}
.card .ico{width:48px;height:48px;border-radius:12px;object-fit:cover;grid-row:1}
.card .ct{min-width:0}.card .ct b{display:block;font-size:17px;line-height:1.25}
.kind{color:var(--mute);font-size:13px}
.card .tz{grid-column:1 / -1;color:var(--mute);font-size:14px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card[open] .tz{display:none}
.chev{width:9px;height:9px;border-right:2px solid var(--mute);border-bottom:2px solid var(--mute);transform:rotate(45deg);transition:transform .2s;justify-self:center;margin-top:-4px}
.card[open] .chev{transform:rotate(-135deg);margin-top:4px}
.cbody{padding:2px 16px 16px;display:flex;flex-direction:column;gap:12px;animation:rise .22s ease}
.cbody p{margin:0;color:var(--mute);font-size:15px;line-height:1.5}
.tags{display:flex;flex-wrap:wrap;gap:6px}.tags span,.st{font-size:12px;padding:2px 9px;border-radius:999px;border:1px solid var(--line);color:var(--mute)}
.st{border-color:var(--gold);color:var(--gold);align-self:flex-start}
.cbody .btn{align-self:flex-start;min-height:40px;font-size:14px}
.sech{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:36px 0 12px}.sech h2{margin:0}
.btn.sm{min-height:36px;padding:0 14px;font-size:14px;cursor:pointer;font:inherit;font-size:14px;font-weight:600}
@keyframes rise{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.cbody{animation:none}.chev,.card{transition:none}}
.tl{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid var(--line)}
.tl li{position:relative;padding:0 0 18px 16px}.tl li::before{content:"";position:absolute;left:-25px;top:6px;width:12px;height:12px;border-radius:50%;background:var(--accent);border:2px solid var(--bg)}
.tl time{font-size:13px;color:var(--gold);font-weight:600}.tl h3{margin:2px 0;font-size:16px}.tl h3 a{text-decoration:none}.tl p{margin:0;color:var(--mute);font-size:14.5px}
footer{margin:40px 0 32px;color:var(--mute);font-size:14px;border-top:1px solid var(--line);padding-top:16px}
`;
const card = (a) => `<details class="card" id="${esc(a.slug)}"><summary><img class="ico" src="icons/${esc(a.icon.split('/').pop())}" alt="" width="48" height="48"><span class="ct"><b>${esc(a.name)}</b><span class="kind">${esc(a.kind)}</span></span><span class="chev" aria-hidden="true"></span><span class="tz">${esc(a.text)}</span></summary><div class="cbody">${a.status ? `<span class="st">${esc(a.status)}</span>` : ''}<p>${esc(a.text)}</p>${a.tags.length ? `<div class="tags">${a.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}${a.link ? `<a class="btn" href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.cta || 'Open')}</a>` : ''}</div></details>`;
const tl = milestones.map((m) => `<li><time datetime="${esc(m.date)}">${esc(month(m.date))}</time><h3><a href="#${esc(m.slug)}">${esc(m.title)}</a></h3><p>${esc(m.kind)}</p></li>`).join('');
const hub = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)} ecosystem</title>
<meta name="description" content="Apps and tools by Ashraf Abdalla, Nairobi, Kenya. One TriBridge account works across them."><meta name="color-scheme" content="light dark">
<link rel="icon" href="brand/tribridge-mark.png"><style>${css}</style></head><body>
<div class="w"><header class="top"><div class="brandrow"><a class="brand" href="./"><img src="brand/tribridge-mark.png" alt=""><div><b>${esc(brand)}</b><span>Nairobi, Kenya</span></div></a><a class="btn" href="account/">${esc(brand)} account</a></div></header>
<main><h1>One account. Every ${esc(brand)} app.</h1><p class="lead">Apps, websites and tools by Ashraf Abdalla. Create a ${esc(brand)} account once and sign in with it wherever you see the button.</p>
<div class="sech"><h2>Apps and tools</h2><button class="btn ghost sm" id="all" type="button">Expand all</button></div><div class="grid">${listed.map(card).join('')}</div>
${milestones.length ? `<h2>Milestones</h2><ol class="tl">${tl}</ol>` : ''}</main>
<footer>Built by Ashraf Abdalla, Nairobi, Kenya.${portfolioUrl && isHttps(portfolioUrl) ? ` <a href="${esc(portfolioUrl)}">Portfolio</a>` : ''}</footer></div><script>
(function(){var cards=[].slice.call(document.querySelectorAll('details.card')),all=document.getElementById('all');
function allOpen(){return cards.every(function(c){return c.open})}
function sync(){all.textContent=allOpen()?'Collapse all':'Expand all'}
all.addEventListener('click',function(){var o=allOpen();cards.forEach(function(c){c.open=!o});sync()});
cards.forEach(function(c){c.addEventListener('toggle',sync)});
function go(){var id=decodeURIComponent(location.hash.slice(1)),el=id&&document.getElementById(id);if(el&&el.tagName==='DETAILS'){el.open=true;setTimeout(function(){el.scrollIntoView({block:'center'})},60)}}
addEventListener('hashchange',go);go();sync();})();
</script></body></html>
`;
wr('docs/index.html', hub);

/* ---------- connect page: exact snippets with your real addresses ---------- */
const tpl = (p) => rd('templates/' + p).replaceAll('__BASE__', base).replaceAll('__PROVIDER__', providerId);
const siteHost = (() => { try { return new URL(supabaseUrl).host; } catch { return ''; } })();
const blocks = [
  ['TriBridge ID, Supabase: Site URL', base, 1],
  ['TriBridge ID, Supabase: Authorization path', '/account/consent.html', 1],
  ['TriBridge ID, Supabase: Redirect URL to allow', base + '/**', 1],
  ['Each app project, Supabase: Issuer URL', supabaseUrl ? supabaseUrl + '/auth/v1' : '(add the GitHub secret TRIBRIDGE_SUPABASE_URL first)', 1],
  ['Website or web app: add before </body>', `<script src="${base}/tribridge-ecosystem.js" defer></script>
<tribridge-ecosystem mode="launcher" current="YOUR-SLUG"></tribridge-ecosystem>`],
  ['Website or web app: inline card instead of the floating button', `<tribridge-ecosystem mode="card" current="YOUR-SLUG"></tribridge-ecosystem>`],
  ['Website or web app: Continue with TriBridge button', tpl('web-signin.html.txt')],
  ['React Native or Expo: TribridgeMore.tsx', tpl('TribridgeMore.tsx.txt')],
  ['React Native or Expo: tribridgeSignIn.ts', tpl('tribridgeSignIn.ts.txt')],
  ['Portfolio server: Render environment variable', `ECOSYSTEM_URL = ${base}`],
];
const connect = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect an app to ${esc(brand)}</title><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><style>${css}
pre{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;overflow:auto;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;margin:0 0 8px;max-height:60vh}
.url{white-space:pre-wrap;word-break:break-all}.bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:28px 0 8px}.bar h2{margin:0;font-size:17px}button.btn{cursor:pointer;font:inherit;font-weight:600;min-height:40px;padding:0 16px}
</style></head><body><div class="w"><header class="top"><a class="brand" href="./../"><img src="../brand/tribridge-mark.png" alt=""><div><b>${esc(brand)}</b><span>Connect an app</span></div></a></header>
<h1>Connect an app</h1><p class="lead">Tap Copy, then paste into your file on GitHub. Your real addresses are already filled in.</p>
${blocks.map(([t, c, url], i) => `<div class="bar"><h2>${esc(t)}</h2><button class="btn ghost" data-i="${i}" type="button">Copy</button></div><pre id="b${i}"${url ? ' class="url"' : ''}>${esc(c)}</pre>`).join('\n')}
</div><script>
document.querySelectorAll('button[data-i]').forEach(function(b){b.addEventListener('click',function(){
var t=document.getElementById('b'+b.dataset.i).textContent;
var done=function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},1500)};
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,function(){sel()})}else sel();
function sel(){var r=document.createRange();r.selectNodeContents(document.getElementById('b'+b.dataset.i));var s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Selected, long-press to copy'}
})});
</script></body></html>
`;
wr('docs/connect/index.html', connect);

console.log(`Built ${listed.length} listed apps (${apps.length - listed.length} unlisted), ${milestones.length} milestones. Base: ${base}${supabaseUrl ? '' : '  (TriBridge ID not connected yet: add the secrets TRIBRIDGE_SUPABASE_URL and TRIBRIDGE_SUPABASE_KEY)'}`);
