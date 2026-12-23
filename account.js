// Email accounts and cloud saves (Supabase). Screens are in ui.js; the table is in sql/setup.sql.
// The key below is the public one. The database only lets a signed-in player reach their own career.
(function () {
'use strict';
const URL_ = 'https://pzafljnogyjmdkljlpbp.supabase.co', KEY = 'sb_publishable_jJ4mpTB1frmKlGs5HkHLMw_fK8DmM1d', TABLE = 'odd_loads_careers';
const link = new URLSearchParams(location.hash.slice(1)); // read before the library clears it
const sb = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'oddloads.auth' } });
const writer = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join(''); // this open page
let me = null, rev = 0, busy = Promise.resolve(), leaving = false, lost = () => { };
const say = m => Object.assign(new Error(m), { say: m });
const SAY = {
  invalid_credentials: 'That email and password do not match an account.', user_already_exists: 'That email already has an account. Sign in, or reset the password.', email_exists: 'That email already has an account. Sign in, or reset the password.',
  weak_password: 'Pick a stronger password. Longer is better.', same_password: 'That is already your password. Pick a different one.', email_address_invalid: 'That email address does not look right.', validation_failed: 'That email address does not look right.',
  over_email_send_rate_limit: 'Too many emails were sent in the last hour. Try again later.', over_request_rate_limit: 'Too many tries. Wait a few minutes.', email_address_not_authorized: 'The email service is still in test mode and cannot send to that address yet.',
  email_not_confirmed: 'Open the link in the email we sent you first.', signup_disabled: 'New accounts are turned off right now.'
};
const fail = e => { if (e.say) return e; if (SAY[e.code]) return say(SAY[e.code]); if (e.name === 'AuthRetryableFetchError' || /fetch|network/i.test(e.message || '')) return say('Could not reach the account service. Check your connection.'); console.warn('account', e); return say('Something went wrong. Try again in a moment.'); };
const ok = r => { if (r.error) throw fail(r.error); return r.data; };
const limit = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(say('The save service did not answer. Try again in a moment.')), 15000))]);
const slot = () => 'oddloads.' + me.id;
const setRev = n => { rev = n; try { localStorage.setItem(slot() + '.rev', n); } catch (e) { } };
function use(user) { me = { id: user.id, email: user.email }; try { rev = +localStorage.getItem(slot() + '.rev') || 0; } catch (e) { rev = 0; } }
const strong = p => { if (p.length < 8) throw say('Passwords need at least 8 characters.'); };
const read = async cols => ok(await limit(sb.from(TABLE).select(cols).eq('user_id', me.id).maybeSingle()));
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && me && !leaving) setTimeout(() => { me = null; lost(); }, 0); });
window.Account = {
  get email() { return me && me.email; }, get slot() { return slot(); }, set onLost(f) { lost = f; },
  // where to begin: 'in', 'out', 'reset' (came from a reset email) or 'badlink' (that email's link is used up)
  async begin() {
    const type = link.get('type'), bad = link.get('error'); if (bad) history.replaceState(null, '', location.pathname);
    const { data } = await sb.auth.getSession(); if (data.session) use(data.session.user);
    if (bad) return 'badlink'; if (type === 'recovery') return me ? 'reset' : 'badlink'; return me ? 'in' : 'out';
  },
  async signUp(email, p) { strong(p); const d = ok(await sb.auth.signUp({ email: email.trim(), password: p, options: { emailRedirectTo: location.origin + location.pathname } })); if (d.session) { use(d.user); return true; } if (d.user && d.user.identities && !d.user.identities.length) throw say(SAY.email_exists); return false; },
  async signIn(email, p) { use(ok(await sb.auth.signInWithPassword({ email: email.trim(), password: p })).user); },
  async forgot(email) { ok(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname })); },
  async setPassword(p) { strong(p); ok(await sb.auth.updateUser({ password: p })); await sb.auth.signOut({ scope: 'others' }).catch(() => { }); },
  async signOut() { leaving = true; try { await sb.auth.signOut({ scope: 'local' }); } finally { leaving = false; } me = null; rev = 0; },
  // the account's career if another device saved it, or null when nothing is newer
  async pull() { const d = await read('rev,career'); return !d || d.rev === rev ? null : { text: d.career, rev: d.rev }; },
  // a new device knows no version yet, so anything saved counts as newer
  took: setRev,
  // Saves in order. The database only accepts it if nobody else saved since we last looked.
  push(text, force) {
    return busy = busy.catch(() => { }).then(async () => {
      if (!me) return 'out'; let base = rev;
      const now = await read('rev,writer');
      if (now && now.rev !== base) { if (!force && !(now.writer === writer && now.rev === base + 1)) return 'conflict'; base = now.rev; } // same writer: our own save whose answer got lost
      if (!now) base = 0;
      const row = { rev: base + 1, writer, career: text, saved_at: new Date().toISOString() };
      const r = await limit(now ? sb.from(TABLE).update(row).eq('user_id', me.id).eq('rev', base).select('rev') : sb.from(TABLE).insert({ user_id: me.id, ...row }).select('rev'));
      if (r.error && r.error.code === '23505') return 'conflict'; if (!ok(r).length) return 'conflict'; setRev(base + 1); return 'ok';
    });
  }
};
})();
