/* Sign-in screen and the link to the local server (server.js + api.js).
   Without the server (for example on GitHub Pages) the app stays in demo mode and keeps leads in the browser. */
window.TatooaAccount = (() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const state = { server: false, database: false, user: null };
  const listeners = [];

  async function call(path, method = 'GET', body) {
    const headers = { 'X-Tatooa': '1' };
    if (body) headers['Content-Type'] = 'application/json';
    const r = await fetch(path, { method, headers, body: body && JSON.stringify(body), cache: 'no-store' });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) throw Object.assign(new Error((data && data.error) || 'השרת לא ענה.'), { status: r.status });
    return data;
  }

  const changed = () => { render(); listeners.forEach(f => f()); };

  async function refresh() {
    try {
      const me = await call('api/auth/me');
      Object.assign(state, { server: true, database: !!me.database, user: me.user });
    } catch (e) { Object.assign(state, { server: false, database: false, user: null }); }
    changed();
  }

  // Asks the database itself, so "connected" is never just a guess from the settings.
  async function checkDatabase() {
    const out = $('#dbStatus');
    if (!state.server) { out.className = 'db-status off'; out.textContent = 'אין שרת: מצב הדגמה, הנתונים נשמרים רק בדפדפן הזה.'; return; }
    out.className = 'db-status'; out.textContent = 'בודק את מסד הנתונים…';
    try {
      const r = await call('api/db-check');
      out.className = 'db-status on';
      out.textContent = `מחובר ל־Neon ✓ · שעון המסד: ${new Date(r.server_time).toLocaleString('he-IL')} · פניות שמורות במסד: ${r.leads}`;
    } catch (e) {
      out.className = 'db-status off';
      out.textContent = state.database ? 'מסד הנתונים לא ענה. ראו את חלון השרת.' : 'מסד הנתונים לא מחובר: חסר DATABASE_URL בקובץ .env.';
    }
  }

  function render() {
    const u = state.user;
    $('#navAccount').translate = !u; // a person's name is not translated (i18n.js)
    $('#navAccount').textContent = u ? u.name : 'התחברות';
    $('#authForms').hidden = !state.server || !!u;
    $('#authUser').hidden = !u;
    if (u) { $('#userName').textContent = u.name; $('#userEmail').textContent = u.email; }
  }

  function bind(form, path) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const err = form.querySelector('.error'), button = form.querySelector('button[type=submit]');
      err.hidden = true; button.disabled = true;
      try {
        const body = Object.fromEntries(new FormData(form));
        const r = await call(path, 'POST', body);
        state.user = r.user; form.reset(); changed(); checkDatabase();
        $('#authUser h2').focus();
      } catch (x) { err.textContent = x.message; err.hidden = false; }
      button.disabled = false;
    });
  }

  bind($('#signupForm'), 'api/auth/signup');
  bind($('#loginForm'), 'api/auth/login');
  $('#logoutBtn').addEventListener('click', async () => {
    try { await call('api/auth/logout', 'POST'); state.user = null; changed(); } catch (e) { /* stay signed in */ }
  });
  $('#dbRecheck').addEventListener('click', checkDatabase);

  const ready = refresh();
  return { state, call, ready, refresh, checkDatabase, onChange: f => listeners.push(f) };
})();
