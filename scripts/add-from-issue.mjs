// Turns a filled-in "Add a project" issue into apps/<slug>.json (and an icon, if one was attached).
// Only runs for issues opened by you or your collaborators (checked in the workflow).
import fs from 'node:fs';
import path from 'node:path';

const body = process.env.ISSUE_BODY || '';
const tmp = process.env.RUNNER_TEMP || '.';
const reply = (text, added) => {
  fs.writeFileSync(path.join(tmp, 'issue-result.md'), text + '\n');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `added=${added ? 'true' : 'false'}\n`);
};

const fields = {};
for (const part of body.split(/^### /m).slice(1)) {
  const nl = part.indexOf('\n');
  const label = part.slice(0, nl).trim();
  const value = part.slice(nl + 1).trim();
  fields[label] = value === '_No response_' ? '' : value;
}
const get = (label) => fields[label] || '';
const one = (s, n) => String(s).replace(/\s+/g, ' ').trim().slice(0, n);

const name = one(get('Name'), 60);
const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
if (!name || slug.length < 2) { reply('I could not read a name from this form, so nothing was added. Open a new issue and fill in the Name.', false); process.exit(0); }
if (fs.existsSync(`apps/${slug}.json`)) { reply(`There is already a project called **${name}** (apps/${slug}.json). To change it, edit that file on GitHub.`, false); process.exit(0); }

const text = one(get('Description'), 400);
const link = one(get('Link'), 600);
if (!text) { reply('The description was empty, so nothing was added.', false); process.exit(0); }
if (link && !/^https:\/\//i.test(link)) { reply('The link must start with https:// so nothing was added.', false); process.exit(0); }
const today = new Date().toISOString().slice(0, 10);
let date = one(get('Milestone date'), 10) || today;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) date = today;

const statusMap = { 'Released': '', 'In development': 'In development', 'Beta': 'Beta' };
const where = get('Where it should appear');
const manifest = {
  name,
  kind: one(get('What kind of project is it'), 40) || 'Project',
  text,
  ...(statusMap[get('Status')] ? { status: statusMap[get('Status')] } : {}),
  date,
  ...(link ? { link, cta: one(get('Button text'), 24) || 'Open' } : {}),
  tags: one(get('Tags'), 200).split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6),
  listed: !where.startsWith('Nowhere'),
  portfolio: where.startsWith('Everywhere'),
};
fs.mkdirSync('apps', { recursive: true });
fs.writeFileSync(`apps/${slug}.json`, JSON.stringify(manifest, null, 2) + '\n');

let iconNote = 'No icon was attached, so a letter icon was made. To use your own, upload a square picture named `' + slug + '.png` into `assets/icons`.';
const m = get('Icon').match(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/) || get('Icon').match(/src="(https:\/\/[^"]+)"/);
if (m) {
  try {
    const host = new URL(m[1]).hostname;
    if (!/(^|\.)github\.com$|(^|\.)githubusercontent\.com$/.test(host)) throw new Error('the picture must be uploaded to GitHub');
    const r = await fetch(m[1], { redirect: 'follow' });
    const type = (r.headers.get('content-type') || '').split(';')[0];
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[type];
    if (!r.ok || !ext) throw new Error('it must be a png, jpg or webp picture');
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 400000) throw new Error('the picture is bigger than 400 KB');
    fs.mkdirSync('assets/icons', { recursive: true });
    fs.writeFileSync(`assets/icons/${slug}.${ext}`, buf);
    iconNote = 'Your icon was saved.';
  } catch (e) { iconNote = `The icon could not be used (${e.message}), so a letter icon was made.`; }
}

const where2 = manifest.portfolio ? 'the hub, the "More from TriBridge" panels and the portfolio' : manifest.listed ? 'the hub and the "More from TriBridge" panels' : 'nowhere yet (draft)';
reply(`Added **${name}**. It will appear in ${where2} within about a minute.\n\n${iconNote}\n\nTo edit it later, open \`apps/${slug}.json\` on GitHub.`, true);
