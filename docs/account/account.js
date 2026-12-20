(function () {
  'use strict';
  var C = window.TRIBRIDGE || {};
  var $ = function (id) { return document.getElementById(id); };
  var show = function (id, on) { $(id).hidden = !on; };
  var say = function (id, text, kind) { var n = $(id); n.textContent = text || ''; n.className = 'msg ' + (kind || ''); n.hidden = !text; if (text && window.TBFog) window.TBFog.clear(); };
  var fog = function (on) { if (window.TBFog) { if (on) window.TBFog.start(); else window.TBFog.clear(true); } };

  if (!C.supabaseUrl || !C.supabaseKey || !window.supabase) { show('off', true); return; }
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

  function nextUrl() {
    var n = new URLSearchParams(location.search).get('next');
    if (!n) return '';
    try { var u = new URL(n, location.href); return u.origin === location.origin ? u.href : ''; } catch (e) { return ''; }
  }
  function busy(form, on) { form.querySelectorAll('button[type=submit]').forEach(function (b) { b.disabled = on; }); }
  function tab(which) {
    var inn = which === 'in';
    show('f-in', inn); show('f-up', !inn); show('f-forgot', false);
    $('tab-in').setAttribute('aria-selected', inn); $('tab-up').setAttribute('aria-selected', !inn);
    $('t-out').textContent = inn ? 'Sign in' : 'Create account';
    $('lead-out').textContent = inn ? (nextUrl() ? 'Sign in to continue. One TriBridge account works across all our apps.' : 'One account for all TriBridge apps.') : 'One account works across every TriBridge app.';
    say('msg-out', '');
  }
  $('tab-in').onclick = function () { tab('in'); };
  $('tab-up').onclick = function () { tab('up'); };
  $('forgot').onclick = function () { show('f-in', false); show('f-forgot', true); $('fg-email').value = $('in-email').value; say('msg-out', ''); };
  $('back').onclick = function () { tab('in'); };
  if (nextUrl()) $('lead-out').textContent = 'Sign in to continue. One TriBridge account works across all our apps.';

  $('f-in').onsubmit = async function (e) {
    e.preventDefault(); busy(this, true); say('msg-out', '');
    var r = await sb.auth.signInWithPassword({ email: $('in-email').value.trim(), password: $('in-pass').value });
    busy(this, false);
    if (r.error) return say('msg-out', r.error.message, 'bad');
    var n = nextUrl(); if (n) location.replace(n); else route(r.data.session);
  };
  $('f-up').onsubmit = async function (e) {
    e.preventDefault();
    var name = $('up-name').value.trim();
    if ($('up-pass').value.length < 8) return say('msg-out', 'Use at least 8 characters for the password.', 'bad');
    busy(this, true); say('msg-out', '');
    var r = await sb.auth.signUp({ email: $('up-email').value.trim(), password: $('up-pass').value, options: { data: { full_name: name, name: name }, emailRedirectTo: location.origin + location.pathname } });
    busy(this, false);
    if (r.error) return say('msg-out', r.error.message, 'bad');
    if (r.data.session) { var n = nextUrl(); if (n) location.replace(n); else route(r.data.session); }
    else say('msg-out', 'Account created. Check your email and tap the link to confirm it, then sign in.', 'good');
  };
  $('f-forgot').onsubmit = async function (e) {
    e.preventDefault(); busy(this, true);
    var r = await sb.auth.resetPasswordForEmail($('fg-email').value.trim(), { redirectTo: location.origin + location.pathname });
    busy(this, false);
    say('msg-out', r.error ? r.error.message : 'If that email has an account, a reset link is on its way.', r.error ? 'bad' : 'good');
  };
  $('f-reset').onsubmit = async function (e) {
    e.preventDefault(); busy(this, true);
    var r = await sb.auth.updateUser({ password: $('rs-pass').value });
    busy(this, false);
    if (r.error) return say('msg-reset', r.error.message, 'bad');
    say('msg-reset', 'Password saved.', 'good');
    setTimeout(async function () { var s = await sb.auth.getSession(); route(s.data.session); }, 800);
  };
  $('f-name').onsubmit = async function (e) {
    e.preventDefault(); busy(this, true); say('msg-in', '');
    var name = $('nm').value.trim();
    var r = await sb.auth.updateUser({ data: { full_name: name, name: name } });
    if (!r.error) { try { await sb.from('profiles').update({ full_name: name }).eq('id', r.data.user.id); } catch (x) { /* profile row is optional */ } }
    busy(this, false);
    if (r.error) return say('msg-in', r.error.message, 'bad');
    $('who-name').textContent = name || 'No name yet'; $('av').textContent = (name || r.data.user.email || '?').charAt(0).toUpperCase();
    say('msg-in', 'Saved.', 'good');
  };
  $('signout').onclick = async function () { await sb.auth.signOut(); route(null); };

  function when(iso) { try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; } }
  async function loadApps() {
    var r;
    try { r = await sb.auth.oauth.listGrants(); } catch (e) { return; }
    if (!r || r.error) return;
    var ul = $('apps'); ul.innerHTML = '';
    (r.data || []).forEach(function (g) {
      var li = document.createElement('li'), d = document.createElement('div');
      var b = document.createElement('b'); b.textContent = g.client && g.client.name || 'App';
      var s = document.createElement('span'); s.textContent = 'Allowed ' + when(g.granted_at) + (g.scopes && g.scopes.length ? ' - ' + g.scopes.join(', ') : '');
      d.appendChild(b); d.appendChild(s);
      var btn = document.createElement('button'); btn.className = 'btn ghost small'; btn.type = 'button'; btn.textContent = 'Remove';
      btn.onclick = async function () {
        btn.disabled = true;
        var x = await sb.auth.oauth.revokeGrant({ clientId: g.client.id });
        if (x.error) { btn.disabled = false; say('msg-in', x.error.message, 'bad'); } else loadApps();
      };
      li.appendChild(d); li.appendChild(btn); ul.appendChild(li);
    });
    show('apps-card', true); show('apps-empty', !(r.data || []).length);
  }
  function route(session) {
    show('off', false);
    if (!session) { show('out', true); show('in', false); show('reset', false); fog(true); return; }
    fog(false);
    var u = session.user, name = (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || '';
    $('who-name').textContent = name || 'No name yet'; $('who-email').textContent = u.email || ''; $('nm').value = name;
    $('av').textContent = (name || u.email || '?').charAt(0).toUpperCase();
    show('out', false); show('reset', false); show('in', true);
    loadApps();
  }
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') { fog(false); show('out', false); show('in', false); show('reset', true); } });
  sb.auth.getSession().then(function (r) {
    if (!$('reset').hidden) return;
    var n = nextUrl();
    if (r.data.session && n) { location.replace(n); return; }
    route(r.data.session);
  });
})();
