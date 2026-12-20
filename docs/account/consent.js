(function () {
  'use strict';
  var C = window.TRIBRIDGE || {};
  var $ = function (id) { return document.getElementById(id); };
  var only = function (id) { ['load', 'err', 'ask'].forEach(function (x) { $(x).hidden = x !== id; }); };
  var fail = function (t, m) { $('err-t').textContent = t; $('err-m').textContent = m; only('err'); };
  var LABELS = { openid: 'Confirm that it is you', email: 'See your email address', profile: 'See your name and picture', phone: 'See your phone number' };

  if (!C.supabaseUrl || !C.supabaseKey || !window.supabase) return fail('TriBridge ID is not connected', 'Add the secrets TRIBRIDGE_SUPABASE_URL and TRIBRIDGE_SUPABASE_KEY in the ecosystem repo settings, then run the Ecosystem workflow.');
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  var id = new URLSearchParams(location.search).get('authorization_id');
  if (!id) return only('err');

  function toSignIn() { location.replace('./?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); }
  function go(url) { location.href = url; }

  (async function () {
    var s = await sb.auth.getSession();
    if (!s.data.session) return toSignIn();
    var r = await sb.auth.oauth.getAuthorizationDetails(id);
    if (r.error) return fail('This request cannot be used', r.error.message + ' Go back to the app and try again.');
    var d = r.data;
    if (!d || !d.authorization_id) { if (d && d.redirect_url) return go(d.redirect_url); return fail('This request cannot be used', 'Go back to the app and try again.'); }
    var name = d.client && d.client.name || 'This app';
    $('h').textContent = 'Allow ' + name + ' to use your TriBridge account?';
    $('who').textContent = name + ' wants to sign you in.';
    $('me').textContent = (d.user && d.user.email) || s.data.session.user.email || '';
    var ul = $('scopes'); ul.innerHTML = '';
    String(d.scope || 'openid email').split(/\s+/).filter(Boolean).forEach(function (sc) {
      var li = document.createElement('li'); li.textContent = LABELS[sc] || sc; ul.appendChild(li);
    });
    only('ask');
    function lock(on) { $('ok').disabled = on; $('deny').disabled = on; }
    async function decide(approve) {
      lock(true); $('msg').hidden = true;
      var x = approve ? await sb.auth.oauth.approveAuthorization(id) : await sb.auth.oauth.denyAuthorization(id);
      if (x.error) { lock(false); $('msg').textContent = x.error.message; $('msg').className = 'msg bad'; $('msg').hidden = false; return; }
      if (x.data && x.data.redirect_url) go(x.data.redirect_url);
    }
    $('ok').onclick = function () { decide(true); };
    $('deny').onclick = function () { decide(false); };
    $('switch').onclick = async function () { await sb.auth.signOut(); toSignIn(); };
  })().catch(function (e) { fail('Something went wrong', String(e && e.message || e)); });
})();
