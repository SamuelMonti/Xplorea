// With a Resend key: a new account opens only after the link in the email.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { createClient } = require('@supabase/supabase-js');

const PORT = 3986;
const BASE = `http://localhost:${PORT}`;
const PASSWORD = 'Bertoua-2026';
let server;
let log = '';
const connect = () => createClient(`${BASE}/supabase`, 'local-public-key', { auth: { persistSession: false, autoRefreshToken: false } });
const mails = () => [...log.matchAll(/^MAIL (.+)$/gm)].map((match) => JSON.parse(match[1]));
const linkIn = (mail) => /href="([^"]+)"/.exec(mail.html)[1].replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code));
const signUp = (email, password = PASSWORD, data = {}) => connect().auth.signUp({ email, password, options: { emailRedirectTo: `${BASE}/login.html`, data: { full_name: 'Marie', phone: '699112233', lang: 'fr', ...data } } });
const signIn = (email, password = PASSWORD) => connect().auth.signInWithPassword({ email, password });

before(async () => {
  server = spawn(process.execPath, ['--require', path.join(__dirname, 'fake-resend.js'), 'server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, SKIP_ENV_FILE: '1', PORT, DATA_DIR: ':memory:', SUPABASE_URL: '', GMAIL_USER: '', GMAIL_APP_PASSWORD: '', RESEND_API_KEY: 'test', EMAIL_FROM: '', SECRET_KEY: '', ADMIN_EMAIL: 'admin@test.cm', ADMIN_PASSWORD: 'admin-pass-1', ANTHROPIC_API_KEY: '' }
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (data) => { log += data; if (log.includes('running')) resolve(); });
    server.stderr.on('data', (data) => { log += data; });
    server.on('exit', () => reject(new Error(log)));
  });
});
after(() => server.kill());

test('the link in the email opens the account, for a user and a partner', async () => {
  for (const [email, data] of [['user@owner.cm', {}], ['partner@owner.cm', { role: 'partner', businesses: [{ name: 'Hotel One', type: 'Hotel' }] }]]) {
    const { data: created, error } = await signUp(email, PASSWORD, data);
    assert.equal(error, null);
    assert.equal(created.session, null);
    assert.equal((await signIn(email)).error.code, 'email_not_confirmed');
    const mail = mails().at(-1);
    assert.deepEqual([mail.to[0], mail.subject], [email, 'Confirmez votre adresse e-mail']);
    const answer = await fetch(linkIn(mail), { redirect: 'manual' });
    const target = new URL(answer.headers.get('location'));
    assert.equal(target.pathname, '/login.html');
    assert.ok(new URLSearchParams(target.hash.slice(1)).get('access_token'));
    assert.equal((await signIn(email)).error, null);
    assert.match((await fetch(linkIn(mail), { redirect: 'manual' })).headers.get('location'), /otp_expired/, 'a link works once');
    assert.equal((await signUp(email, 'Other-pass-2027')).error.code, 'user_already_exists', 'nobody replaces a confirmed account');
  }
  assert.equal((await signIn('admin@test.cm', 'admin-pass-1')).error, null, 'the administrator is not blocked');
});

test('an email that cannot leave gives a clear message and no blocked account', async () => {
  for (let i = 0; i < 2; i++) assert.equal((await signUp('someone@broken.cm')).error.code, 'email_not_sent');
  assert.equal((await signIn('someone@broken.cm')).error.code, 'invalid_credentials');
});

test('Resend in test mode: any other address can still sign up and sign in', async () => {
  for (const [email, data] of [['someone@else.cm', {}], ['hotel@else.cm', { role: 'partner', businesses: [{ name: 'Hotel Two', type: 'Hotel' }] }]]) {
    const { data: created, error } = await signUp(email, PASSWORD, data);
    assert.equal(error, null);
    assert.ok(created.session);
    assert.equal((await signIn(email)).error, null);
    assert.equal((await signIn(email, 'wrong-pass')).error.code, 'invalid_credentials');
    assert.equal((await signUp(email, 'Other-pass-2027')).error.code, 'user_already_exists');
  }
});

test('emails cannot be sent again and again to the same address', async () => {
  assert.equal((await signUp('flood@owner.cm')).error, null);
  const count = mails().length;
  assert.equal((await connect().auth.resend({ type: 'signup', email: 'flood@owner.cm' })).error.code, 'over_email_send_rate_limit');
  assert.equal((await signUp('flood@owner.cm')).error.code, 'over_email_send_rate_limit');
  assert.equal((await connect().auth.resend({ type: 'signup', email: 'nobody@owner.cm' })).error, null);
  assert.equal(mails().length, count);
});
