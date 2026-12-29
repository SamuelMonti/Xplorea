// A small stand-in for Supabase, used on your own computer until a real project is connected
// (SUPABASE_URL in .env). It runs the very same schema.sql, security rules included, in a real
// Postgres engine (PGlite) kept in backend/data/pg. It never runs in production.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const express = require('express');
const { rateLimit } = require('express-rate-limit');

const scrypt = promisify(crypto.scrypt);
const SUPABASE = path.join(__dirname, '../../../supabase');
const HOUR = 3600;
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const b64 = (value) => Buffer.from(value).toString('base64url');
const uuid = (value) => (/^[0-9a-f-]{36}$/i.test(value) ? value : '00000000-0000-0000-0000-000000000000');

class ApiError extends Error {
  constructor(status, code, message) { super(message); Object.assign(this, { status, code }); }
}

async function open(folder) {
  const { PGlite } = await import('@electric-sql/pglite');
  if (folder) fs.mkdirSync(path.dirname(folder), { recursive: true });
  const db = await PGlite.create(folder || undefined);
  const fresh = !(await db.query("select 1 from pg_namespace where nspname = 'auth'")).rows.length;
  await db.exec("set timezone = 'UTC'");
  await db.transaction(async (tx) => {
    if (fresh) await tx.exec(fs.readFileSync(path.join(__dirname, 'bootstrap.sql'), 'utf8'));
    await tx.exec(fs.readFileSync(path.join(SUPABASE, 'schema.sql'), 'utf8'));
    if (fresh) await tx.exec(fs.readFileSync(path.join(SUPABASE, 'seed.sql'), 'utf8'));
  });
  return db;
}

module.exports = async function local({ folder, jwtSecret, publicKey, secretKey, sendMail, mustConfirm = false }) {
  const db = await open(folder);
  const router = express.Router();
  router.use(express.json({ limit: '1mb' }));

  // ---- Who is asking ----
  const sign = (text) => crypto.createHmac('sha256', jwtSecret).update(text).digest('base64url');
  function makeToken(claims) {
    const text = `${b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64(JSON.stringify(claims))}`;
    return `${text}.${sign(text)}`;
  }
  function readToken(token) {
    const [head, body, signature] = String(token).split('.');
    if (!signature) return null;
    const good = Buffer.from(sign(`${head}.${body}`));
    const given = Buffer.from(signature);
    if (good.length !== given.length || !crypto.timingSafeEqual(good, given)) return null;
    const claims = JSON.parse(Buffer.from(body, 'base64url'));
    return claims.exp > Date.now() / 1000 ? claims : null;
  }
  function caller(req) {
    const token = (req.get('authorization') || '').replace(/^Bearer /i, '') || req.get('apikey');
    if (token === secretKey) return { role: 'service_role', claims: { role: 'service_role' } };
    if (token === publicKey) return { role: 'anon', claims: { role: 'anon' } };
    const claims = readToken(token);
    if (!claims) throw new ApiError(401, 'PGRST301', 'JWT is not valid or has expired');
    return { role: 'authenticated', claims };
  }
  // Runs one request as that person, so the security rules apply exactly as in Supabase.
  const as = ({ role, claims }, work) => db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await tx.exec(`set local role ${role}`);
    return work(tx);
  });

  // ---- Accounts ----
  const auth = express.Router();
  const publicUser = (user) => ({
    id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email, email_confirmed_at: user.email_confirmed_at,
    user_metadata: user.raw_user_meta_data, app_metadata: { provider: 'email' }, identities: [{ id: user.id, provider: 'email' }], created_at: user.created_at
  });
  const findUser = async (email) => (await db.query('select * from auth.users where email = $1', [String(email).trim().toLowerCase()])).rows[0];
  async function hash(password) {
    if (typeof password !== 'string' || password.length < 8) throw new ApiError(422, 'weak_password', 'Password should be at least 8 characters.');
    const salt = crypto.randomBytes(16);
    return `${salt.toString('hex')}:${(await scrypt(password.slice(0, 200), salt, 64)).toString('hex')}`;
  }
  async function correct(password, stored) {
    const [salt, key] = (stored || `${'00'.repeat(16)}:${'00'.repeat(64)}`).split(':').map((part) => Buffer.from(part, 'hex'));
    return crypto.timingSafeEqual(await scrypt(String(password).slice(0, 200), salt, 64), key) && Boolean(stored);
  }
  async function session(user, sessionId) {
    const refresh = crypto.randomBytes(24).toString('base64url');
    const { rows: [row] } = sessionId
      ? await db.query('update auth.sessions set refresh_hash = $2, used_at = now() where id = $1 returning id', [sessionId, sha256(refresh)])
      : await db.query('insert into auth.sessions (user_id, refresh_hash) values ($1, $2) returning id', [user.id, sha256(refresh)]);
    const expires = Math.floor(Date.now() / 1000) + HOUR;
    const claims = { sub: user.id, role: 'authenticated', aud: 'authenticated', email: user.email, session_id: row.id, iat: expires - HOUR, exp: expires };
    return { access_token: makeToken(claims), token_type: 'bearer', expires_in: HOUR, expires_at: expires, refresh_token: refresh, user: publicUser(user) };
  }
  async function sendLink(req, user, kind) {
    const token = crypto.randomBytes(24).toString('base64url');
    await db.query("insert into auth.links values ($1, $2, $3, now() + interval '1 hour')", [sha256(token), user.id, kind]);
    const base = `${req.protocol}://${req.get('host')}`;
    const wanted = String(req.query.redirect_to || '');
    const back = wanted.startsWith(`${base}/`) ? wanted : `${base}/login.html`;
    try {
      await sendMail(kind, user, `${base}${req.baseUrl}/verify?token=${token}&type=${kind}&redirect_to=${encodeURIComponent(back)}`);
    } catch (error) {
      console.error('Email not sent:', error.message);
      await db.query('delete from auth.links where hash = $1', [sha256(token)]);
      throw new ApiError(422, error.reason || 'email_not_sent', 'Error sending email');
    }
  }
  // One confirmation email a minute for each address.
  async function notTooSoon(user) {
    const { rows } = await db.query("select 1 from auth.links where user_id = $1 and kind = 'signup' and expires_at > now() + interval '59 minutes'", [user.id]);
    if (rows.length) throw new ApiError(429, 'over_email_send_rate_limit', 'Please wait before asking for another email');
  }
  async function signedIn(req) {
    const { claims } = caller(req);
    const { rows: [user] } = await db.query('select u.* from auth.users u join auth.sessions s on s.user_id = u.id where u.id = $1 and s.id = $2',
      [uuid(claims.sub), uuid(claims.session_id)]);
    if (!user) throw new ApiError(403, 'session_not_found', 'Session not found');
    return { user, claims };
  }
  const slow = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true, message: { error_code: 'over_request_rate_limit', msg: 'Too many requests' } });

  auth.post('/signup', slow, async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new ApiError(400, 'email_address_invalid', 'Email address is invalid');
    const password = await hash(req.body.password);
    let user = await findUser(email);
    // With a Resend key: like Supabase with "Confirm email" on. Without one: the account is open at once.
    if (user && mustConfirm && !user.email_confirmed_at) {
      // Never confirmed: the person starts again, with the new password.
      await notTooSoon(user);
      await db.query('delete from auth.users where id = $1', [user.id]);
      user = null;
    }
    if (user) throw new ApiError(422, 'user_already_exists', 'User already registered');
    ({ rows: [user] } = await db.query('insert into auth.users (email, password, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, case when $4 then null else now() end) returning *', [email, password, req.body.data || {}, mustConfirm]));
    if (!mustConfirm) return res.json(await session(user));
    try {
      await sendLink(req, user, 'signup');
    } catch (error) {
      if (error.code === 'email_test_mode') {
        // Resend without a domain only writes to its owner. While testing on this computer, everyone else
        // gets an open account. With Gmail or a domain the link arrives, so this never happens.
        await db.query('update auth.users set email_confirmed_at = now() where id = $1', [user.id]);
        return res.json(await session(await findUser(email)));
      }
      await db.query('delete from auth.users where id = $1', [user.id]); // so the person can simply try again
      throw error;
    }
    res.json(publicUser(user));
  });
  auth.post('/resend', slow, async (req, res) => {
    const user = await findUser(req.body.email);
    if (mustConfirm && req.body.type === 'signup' && user && !user.email_confirmed_at) {
      await notTooSoon(user);
      await sendLink(req, user, 'signup');
    }
    res.json({});
  });
  auth.post('/token', slow, async (req, res) => {
    if (req.query.grant_type === 'refresh_token') {
      const { rows: [row] } = await db.query('select s.id as sid, u.* from auth.sessions s join auth.users u on u.id = s.user_id where s.refresh_hash = $1', [sha256(String(req.body.refresh_token))]);
      if (!row) throw new ApiError(400, 'refresh_token_not_found', 'Invalid Refresh Token');
      return res.json(await session(row, row.sid));
    }
    const user = await findUser(req.body.email);
    if (!(await correct(req.body.password, user?.password))) throw new ApiError(400, 'invalid_credentials', 'Invalid login credentials');
    if (mustConfirm && !user.email_confirmed_at) throw new ApiError(400, 'email_not_confirmed', 'Email not confirmed');
    res.json(await session(user));
  });
  auth.get('/verify', async (req, res) => {
    const { rows: [link] } = await db.query('delete from auth.links where hash = $1 and kind = $2 and expires_at > now() returning user_id', [sha256(String(req.query.token)), String(req.query.type)]);
    const base = `${req.protocol}://${req.get('host')}/`;
    const back = String(req.query.redirect_to || '').startsWith(base) ? String(req.query.redirect_to) : `${base}login.html`;
    if (!link) return res.redirect(303, `${back}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`);
    const { rows: [user] } = await db.query('update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1 returning *', [link.user_id]);
    const { user: _, ...tokens } = await session(user);
    res.redirect(303, `${back}#${new URLSearchParams({ ...tokens, type: String(req.query.type) })}`);
  });
  auth.post('/recover', slow, async (req, res) => {
    const user = await findUser(req.body.email);
    if (user) await sendLink(req, user, 'recovery');
    res.json({});
  });
  auth.get('/user', async (req, res) => res.json(publicUser((await signedIn(req)).user)));
  auth.put('/user', async (req, res) => {
    const { user, claims } = await signedIn(req);
    if (req.body.password) {
      if (await correct(req.body.password, user.password)) throw new ApiError(422, 'same_password', 'New password should be different from the old password.');
      await db.query('update auth.users set password = $2 where id = $1', [user.id, await hash(req.body.password)]);
      await db.query('delete from auth.sessions where user_id = $1 and id <> $2', [user.id, claims.session_id]);
    }
    res.json(publicUser(user));
  });
  auth.post('/logout', async (req, res) => {
    const { claims } = caller(req);
    await db.query(`delete from auth.sessions where ${req.query.scope === 'local' ? 'id = $1' : 'user_id = (select user_id from auth.sessions where id = $1)'}`, [uuid(claims.session_id)]);
    res.status(204).end();
  });
  auth.use('/admin', (req, res, next) => { if (caller(req).role !== 'service_role') throw new ApiError(403, 'not_admin', 'User not allowed'); next(); });
  auth.post('/admin/users', async (req, res) => {
    const { email, password, email_confirm: confirmed, user_metadata: data } = req.body;
    if (await findUser(email)) throw new ApiError(422, 'email_exists', 'A user with this email address has already been registered');
    const { rows: [user] } = await db.query('insert into auth.users (email, password, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, case when $4 then now() end) returning *',
      [email.trim().toLowerCase(), await hash(password), data || {}, Boolean(confirmed)]);
    res.json(publicUser(user));
  });
  auth.put('/admin/users/:id', async (req, res) => {
    const { rows: [user] } = await db.query('update auth.users set password = $2 where id = $1 returning *', [uuid(req.params.id), await hash(req.body.password)]);
    if (!user) throw new ApiError(404, 'user_not_found', 'User not found');
    await db.query('delete from auth.sessions where user_id = $1', [user.id]);
    res.json(publicUser(user));
  });

  // ---- Tables and functions (the part of PostgREST the website uses) ----
  const rest = express.Router();
  const name = (value) => (/^[a-z_][a-z0-9_]*$/.test(value) ? `"${value}"` : (() => { throw new ApiError(400, 'PGRST100', 'Name is not valid'); })());
  const columns = (value) => (!value || value === '*' ? '*' : value.split(',').map((item) => name(item.trim())).join(', '));
  const OPERATORS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };

  function where(query, values) {
    const parts = [];
    for (const [key, raw] of Object.entries(query)) {
      if (['select', 'order', 'limit', 'columns', 'on_conflict'].includes(key)) continue;
      const [, operator, value] = /^(\w+)\.(.*)$/s.exec(raw) || [];
      if (operator === 'is' && value === 'null') parts.push(`${name(key)} is null`);
      else if (operator === 'in') { values.push(value.slice(1, -1).split(',').map((item) => item.replace(/^"|"$/g, ''))); parts.push(`${name(key)}::text = any($${values.length})`); }
      else if (OPERATORS[operator]) { values.push(value); parts.push(`${name(key)} ${OPERATORS[operator]} $${values.length}`); }
      else throw new ApiError(400, 'PGRST100', 'Filter is not supported');
    }
    return parts.length ? ` where ${parts.join(' and ')}` : '';
  }
  function answer(req, res, rows, status) {
    if (!/pgrst\.object/.test(req.get('accept') || '')) return res.status(status).json(rows);
    if (rows.length !== 1) throw new ApiError(406, 'PGRST116', 'JSON object requested, multiple (or no) rows returned');
    res.status(status).json(rows[0]);
  }

  rest.post('/rpc/:name', async (req, res) => {
    const result = await as(caller(req), async (tx) => {
      const { rows: [fn] } = await tx.query(`select proargnames as names, (select array_agg(format_type(t, null) order by n) from unnest(proargtypes) with ordinality x(t, n)) as types
        from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`, [req.params.name]);
      if (!fn) throw new ApiError(404, 'PGRST202', 'Function not found');
      const given = Object.entries(req.body || {});
      const list = given.map(([key], index) => {
        const position = (fn.names || []).indexOf(key);
        if (position < 0) throw new ApiError(404, 'PGRST202', 'Function not found');
        return `${name(key)} => $${index + 1}::text::${fn.types[position]}`;
      });
      const { rows } = await tx.query(`select to_json(public.${name(req.params.name)}(${list.join(', ')})) as result`, given.map(([, value]) => (value === null ? null : String(value))));
      return rows[0].result;
    });
    res.json(result === '' ? null : result);
  });
  rest.get('/:table', async (req, res) => {
    const values = [];
    let sql = `select ${columns(req.query.select)} from public.${name(req.params.table)}${where(req.query, values)}`;
    if (req.query.order) sql += ` order by ${req.query.order.split(',').map((item) => { const [column, way] = item.split('.'); return `${name(column)}${way === 'desc' ? ' desc' : ''}`; }).join(', ')}`;
    if (req.query.limit) sql += ` limit ${Number.parseInt(req.query.limit, 10) || 0}`;
    const { rows } = await as(caller(req), (tx) => tx.query(`select coalesce(json_agg(r), '[]') as list from (${sql}) r`, values));
    answer(req, res, rows[0].list, 200);
  });
  async function change(req, res, sql, values, status) {
    const wanted = /return=representation/.test(req.get('prefer') || '');
    const { rows } = await as(caller(req), (tx) => tx.query(wanted
      ? `with r as (${sql} returning ${columns(req.query.select)}) select coalesce(json_agg(r), '[]') as list from r` : sql, values));
    if (wanted) answer(req, res, rows[0].list, status); else res.status(status === 201 ? 201 : 204).end();
  }
  rest.post('/:table', async (req, res) => {
    const list = Array.isArray(req.body) ? req.body : [req.body];
    const keys = Object.keys(list[0] || {}).map(name);
    const table = `public.${name(req.params.table)}`;
    let sql = `insert into ${table} (${keys}) select ${keys} from json_populate_recordset(null::${table}, $1::text::json)`;
    if (/merge-duplicates/.test(req.get('prefer') || '')) sql += ` on conflict (${columns(req.query.on_conflict)}) do update set ${keys.map((key) => `${key} = excluded.${key}`)}`;
    await change(req, res, sql, [JSON.stringify(list)], 201);
  });
  rest.patch('/:table', async (req, res) => {
    const values = [JSON.stringify(req.body)];
    const table = `public.${name(req.params.table)}`;
    const set = Object.keys(req.body).map((key) => `${name(key)} = (select ${name(key)} from json_populate_record(null::${table}, $1::text::json))`);
    await change(req, res, `update ${table} set ${set}${where(req.query, values)}`, values, 200);
  });
  rest.delete('/:table', async (req, res) => {
    const values = [];
    const filter = where(req.query, values);
    if (!filter) throw new ApiError(400, '21000', 'DELETE requires a WHERE clause');
    await change(req, res, `delete from public.${name(req.params.table)}${filter}`, values, 200);
  });

  // ---- Pictures ----
  const storage = express.Router();
  const SIGNATURES = { 'image/jpeg': 'ffd8ff', 'image/png': '89504e470d0a1a0a', 'image/webp': '52494646' };
  storage.get('/object/public/media/*name', async (req, res) => {
    const { rows: [file] } = await db.query("select mime, data from storage.objects where bucket_id = 'media' and name = $1", [req.params.name.join('/')]);
    if (!file) throw new ApiError(404, 'not_found', 'Object not found');
    res.set({ 'Content-Type': file.mime, 'Cache-Control': 'public, max-age=3600', 'Content-Security-Policy': "default-src 'none'; sandbox" }).send(Buffer.from(file.data));
  });
  storage.post('/object/media/*name', express.raw({ type: ['image/*', 'multipart/form-data'], limit: '2mb' }), async (req, res) => {
    let mime = req.get('content-type') || '';
    let data = req.body;
    if (mime.startsWith('multipart/form-data')) {
      const form = await new Response(data, { headers: { 'content-type': mime } }).formData();
      const sent = [...form.values()].find((value) => typeof value !== 'string');
      mime = sent?.type;
      data = sent && Buffer.from(await sent.arrayBuffer());
    }
    if (!SIGNATURES[mime] || !Buffer.isBuffer(data) || !data.toString('hex', 0, 12).startsWith(SIGNATURES[mime])) throw new ApiError(415, 'invalid_mime_type', 'mime type is not supported');
    const who = caller(req);
    const file = req.params.name.join('/');
    await as(who, (tx) => tx.query("insert into storage.objects (bucket_id, name, owner, mime, data) values ('media', $1, $2, $3, $4)", [file, who.claims.sub || null, mime, data]));
    res.json({ Id: crypto.randomUUID(), Key: `media/${file}` });
  });
  storage.delete('/object/media', async (req, res) => {
    await as(caller(req), (tx) => tx.query("delete from storage.objects where bucket_id = 'media' and name = any($1)", [(req.body.prefixes || []).map(String)]));
    res.json([]);
  });

  router.get('/health', (req, res) => res.json({ ok: true }));
  router.use('/auth/v1', auth);
  router.use('/rest/v1', rest);
  router.use('/storage/v1', storage);
  router.use((req, res) => res.status(404).json({ message: 'Not found' }));
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const { code = 'unexpected', message } = error;
    const status = error.status || (code === '42501' ? 403 : code === '23505' || code === '23503' ? 409 : /^[0-9A-Z]{5}$/.test(code) ? 400 : 500);
    if (status === 500) console.error(error);
    res.status(status).json(req.baseUrl.endsWith('/auth/v1') || req.path.startsWith('/auth/')
      ? { code: status, error_code: code, msg: message } : { code, message, details: error.detail || null, hint: error.hint || null });
  });
  return { router, db };
};
