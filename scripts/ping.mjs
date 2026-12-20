// Sends one harmless request to TriBridge ID so Supabase sees activity. Never fails the run.
import fs from 'node:fs';
try {
  let s = {};
  try { s = JSON.parse(fs.readFileSync('config/site.json', 'utf8')); } catch { /* optional file */ }
  const url = String(process.env.TRIBRIDGE_SUPABASE_URL || s.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(process.env.TRIBRIDGE_SUPABASE_KEY || s.supabaseKey || '').trim();
  if (!url || !key) { console.log('TriBridge ID is not connected yet: nothing to ping.'); process.exit(0); }
  const r = await fetch(url + '/rest/v1/profiles?select=id&limit=1', { headers: { apikey: key, Authorization: 'Bearer ' + key } });
  console.log('Ping answered with status', r.status);
} catch (e) { console.log('Ping skipped:', e.message); }
