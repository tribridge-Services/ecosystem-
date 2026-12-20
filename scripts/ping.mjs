// Sends one harmless request to TriBridge ID so Supabase sees activity. Never fails the run.
import fs from 'node:fs';
try {
  const s = JSON.parse(fs.readFileSync('config/site.json', 'utf8'));
  if (!s.supabaseUrl || !s.supabaseKey) { console.log('TriBridge ID is not connected yet: nothing to ping.'); process.exit(0); }
  const r = await fetch(s.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/profiles?select=id&limit=1', { headers: { apikey: s.supabaseKey, Authorization: 'Bearer ' + s.supabaseKey } });
  console.log('Ping answered with status', r.status);
} catch (e) { console.log('Ping skipped:', e.message); }
