// Checks the security rules, bookings and accounts exactly as a browser would use them,
// including what an ordinary user could try from the browser's console.
process.env.SKIP_ENV_FILE = '1';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@supabase/supabase-js');

const PORT = 3987;
const BASE = `http://localhost:${PORT}`;
const PASSWORD = 'Bertoua-2026';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40)]);
let server;
let place;
const visitor = {};

const connect = () => createClient(`${BASE}/supabase`, 'local-public-key', { auth: { persistSession: false, autoRefreshToken: false } });
const ok = ({ data, error }) => { assert.equal(error, null, error?.message); return data; };
const refused = ({ data, error }, pattern) => {
  if (error) { if (pattern) assert.match(error.message, pattern); return; }
  assert.ok(!data || data.length === 0, `should be refused, got ${JSON.stringify(data)}`);
};
const links = async () => [...(await (await fetch(`${BASE}/local/mail`)).text()).matchAll(/href="(http[^"]+\/verify[^"]+)"/g)]
  .map((match) => match[1].replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code)));
async function openLink() {
  const response = await fetch((await links())[0], { redirect: 'manual' });
  return new URLSearchParams(new URL(response.headers.get('location')).hash.slice(1));
}
async function account(email, data = {}) {
  const client = connect();
  ok(await client.auth.signUp({ email, password: PASSWORD, options: { data: { full_name: 'Marie Claire Kana', phone: '+237 699 00 00 00', ...data } } }));
  client.me = ok(await client.auth.signInWithPassword({ email, password: PASSWORD }));
  return client;
}
const api = async (client, method, url, body, headers = {}) => {
  const session = client && (await client.auth.getSession()).data.session;
  const response = await fetch(BASE + url, {
    method, headers: { origin: BASE, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}), ...headers },
    body: body && JSON.stringify(body)
  });
  return { status: response.status, data: await response.json().catch(() => null), headers: response.headers };
};
const booking = (slot, extra = {}) => ({ p_slot: slot, p_people: 2, p_group: 'friends', p_mode: 'shared', p_phone: '+237699000000', ...extra });
const newSlot = async (hours, capacity = 7) => ok(await visitor.admin.from('slots').insert({
  place_id: place.id, starts_at: new Date(Date.now() + hours * 3600000 + Math.floor(Math.random() * 1000000)).toISOString(), capacity
}).select('id').single()).id;

before(async () => {
  server = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT, DATA_DIR: ':memory:', SUPABASE_URL: '', GMAIL_USER: '', GMAIL_APP_PASSWORD: '', RESEND_API_KEY: '', SECRET_KEY: '', ADMIN_EMAIL: 'admin@test.cm', ADMIN_PASSWORD: 'admin-pass-1', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ANTHROPIC_PROFILE: '' }
  });
  let log = '';
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (data) => { log += data; if (log.includes('running')) resolve(); });
    server.stderr.on('data', (data) => { log += data; });
    server.on('exit', () => reject(new Error(log)));
  });
  visitor.guest = connect();
  visitor.admin = connect();
  ok(await visitor.admin.auth.signInWithPassword({ email: 'admin@test.cm', password: 'admin-pass-1' }));
  for (const name of ['a', 'b', 'c', 'd']) visitor[name] = await account(`${name}@test.cm`);
  visitor.partner = await account('p@test.cm', { role: 'partner', businesses: [{ name: 'Hotel One', type: 'Hotel' }, { name: 'Table Two', type: 'Restaurant' }] });
  [place] = ok(await visitor.guest.rpc('list_places'));
});
after(() => server.kill());

test('sign-up without email, sign-in, sign-out and forgotten password', async () => {
  const client = connect();
  ok(await client.auth.signUp({ email: 'new@test.cm', password: PASSWORD, options: { data: { full_name: 'Paul', phone: '699112233', role: 'admin' } } }));
  assert.equal((await links()).length, 0, 'creating an account sends no email');
  ok(await client.auth.signInWithPassword({ email: 'new@test.cm', password: PASSWORD }));
  const [profile] = ok(await client.from('profiles').select('*'));
  assert.deepEqual([profile.full_name, profile.phone, profile.role], ['Paul', '699112233', 'tourist'], 'nobody becomes admin by asking');
  assert.equal((await client.auth.signInWithPassword({ email: 'new@test.cm', password: 'wrong-pass' })).error.code, 'invalid_credentials');
  const token = (await client.auth.getSession()).data.session.access_token;
  ok(await client.auth.signOut().then(({ error }) => ({ data: 1, error })));
  assert.equal((await api(null, 'GET', '/api/identity', null, { Authorization: `Bearer ${token}` })).status, 401);

  ok(await client.auth.resetPasswordForEmail('new@test.cm'));
  const found = await openLink();
  assert.equal(found.get('type'), 'recovery');
  ok(await client.auth.setSession({ access_token: found.get('access_token'), refresh_token: found.get('refresh_token') }));
  ok(await client.auth.updateUser({ password: 'Autre-mot-2027' }));
  ok(await connect().auth.signInWithPassword({ email: 'new@test.cm', password: 'Autre-mot-2027' }));
  assert.equal((await openLink()).get('error_code'), 'otp_expired', 'a link works once');
  // Signing up again with the same address changes nothing.
  assert.equal((await connect().auth.signUp({ email: 'new@test.cm', password: PASSWORD })).error.code, 'user_already_exists');
  ok(await connect().auth.signInWithPassword({ email: 'new@test.cm', password: 'Autre-mot-2027' }));
});

test('an ordinary user cannot change anything reserved to administrators', async () => {
  for (const who of [visitor.a, visitor.guest, visitor.partner]) {
    for (const [table, row] of Object.entries({
      places: { slug: 'hack', category: 'nature', latitude: 1, longitude: 1 }, photos: { url: 'https://x.cm/a.jpg', caption_fr: 'x', caption_en: 'x' },
      faqs: { question_fr: 'x', question_en: 'x', answer_fr: 'x', answer_en: 'x' }, guides: { name: 'x' }, rates: { place_id: place.id, base_price: 1 },
      slots: { place_id: place.id, starts_at: '2030-01-01T10:00:00Z' }, place_translations: { place_id: place.id, lang: 'fr', name: 'x' }
    })) {
      assert.ok((await who.from(table).insert(row)).error, `${table}: insert must fail`);
      refused(await who.from(table).delete().neq(table === 'place_translations' ? 'lang' : 'id', table === 'place_translations' ? 'xx' : 0).select());
    }
    refused(await who.from('rates').update({ base_price: 1 }).gt('id', 0).select());
    refused(await who.from('places').update({ published: false }).gt('id', 0).select());
    for (const [name, args] of [['admin_lists', {}], ['admin_set_partner', { p_id: 1, p_status: 'approved' }], ['admin_cancel_slot', { p_id: 1 }], ['admin_set_payment', { p_id: crypto.randomUUID(), p_status: 'paid' }],
      ['run_jobs', {}], ['take_emails', {}], ['check_identity', { p_user: crypto.randomUUID(), p_session: crypto.randomUUID(), p_id_card: 'x', p_fingerprint: 'x' }], ['count_business', { p_id: 1, p_action: 'view' }]]) {
      assert.ok((await who.rpc(name, args)).error, `${name} must fail`);
    }
  }
  assert.ok((await visitor.a.from('profiles').update({ role: 'admin' }).eq('id', visitor.a.me.user.id)).error, 'role cannot be changed');
  assert.equal(ok(await visitor.guest.rpc('list_places')).length, 9);
  assert.equal(ok(await visitor.guest.rpc('quote', { p_place: place.id, p_people: 1, p_mode: 'shared' })), 5500);
});

test('nobody reads or changes another person’s data (IDOR)', async () => {
  const other = visitor.b.me.user.id;
  refused(await visitor.a.from('profiles').select('*').eq('id', other));
  refused(await visitor.a.from('profiles').update({ full_name: 'x' }).eq('id', other).select());
  for (const table of ['bookings', 'waitlist', 'partner_ids', 'partner_sessions', 'email_outbox']) {
    for (const who of [visitor.a, visitor.guest, visitor.partner]) assert.ok((await who.from(table).select('*')).error, `${table} must stay closed`);
  }
  const slot = await newSlot(72);
  assert.ok((await visitor.b.rpc('create_booking', booking(slot, { p_hours: 40 }))).error, 'hours are limited');
  const mine = ok(await visitor.b.rpc('create_booking', booking(slot, { p_hours: 3 })));
  assert.equal(ok(await visitor.b.rpc('my_bookings')).bookings[0].hours, 3);
  refused(await visitor.a.rpc('cancel_booking', { p_id: mine.id }), /not found/);
  assert.equal(ok(await visitor.a.rpc('my_bookings')).bookings.length, 0);
  refused(await visitor.a.from('notifications').select('*'));
  assert.equal(ok(await visitor.b.from('notifications').select('*')).length, 1);
  assert.ok((await visitor.a.from('businesses').insert({ user_id: visitor.a.me.user.id, business_name: 'Fake', type: 'Hotel' })).error, 'only partners');
  assert.ok((await visitor.guest.from('profiles').select('*')).error);
});

test('partners: the ID card number is needed, kept secret, and guessing is stopped', async () => {
  const { partner, admin } = visitor;
  refused(await partner.from('businesses').select('*'));
  assert.deepEqual((await api(partner, 'GET', '/api/identity')).data, { needed: true, firstTime: true });
  assert.equal((await api(partner, 'POST', '/api/identity', { idCard: 'abc' })).status, 400);
  assert.equal((await api(partner, 'POST', '/api/identity', { idCard: '100 200 300' })).status, 200);
  const [hotel, table] = ok(await partner.from('businesses').select('*').order('id'));
  assert.equal(hotel.business_name, 'Hotel One');
  ok(await partner.from('businesses').update({ latitude: 4.6, longitude: 13.7, phone: '699000000' }).eq('id', hotel.id).select().single());
  assert.ok((await partner.from('businesses').update({ status: 'approved' }).eq('id', hotel.id)).error, 'a partner cannot approve itself');
  assert.ok((await partner.from('businesses').update({ image_url: 'javascript:alert(1)' }).eq('id', hotel.id)).error);
  assert.ok((await partner.from('businesses').update({ image_url: `business/${visitor.a.me.user.id}/x.jpg` }).eq('id', hotel.id)).error);

  // A new session must confirm the number again; a stolen password is not enough.
  const second = connect();
  second.me = ok(await second.auth.signInWithPassword({ email: 'p@test.cm', password: PASSWORD }));
  refused(await second.from('businesses').select('*'));
  refused(await second.from('businesses').update({ phone: '1' }).eq('id', hotel.id).select());
  for (let i = 0; i < 10; i++) assert.equal((await api(second, 'POST', '/api/identity', { idCard: `99999${i}99` })).status, 400);
  assert.equal((await api(second, 'POST', '/api/identity', { idCard: '100200300' })).status, 429, 'locked after 10 errors');
  // Another account cannot use the same card.
  const copy = await account('p2@test.cm', { role: 'partner', businesses: [{ name: 'Copy', type: 'Hotel' }] });
  assert.equal((await api(copy, 'POST', '/api/identity', { idCard: '100-200-300' })).status, 409);
  const copied = ok(await admin.rpc('admin_lists')).partners.find((item) => item.business_name === 'Copy');
  refused(await admin.rpc('admin_set_partner', { p_id: copied.id, p_status: 'approved' }), /ID card number/);

  assert.equal((await api(visitor.a, 'GET', `/api/admin/id-card/${hotel.id}`)).status, 403);
  assert.equal((await api(admin, 'GET', `/api/admin/id-card/${hotel.id}`)).data.idCard, '100200300');
  assert.equal(ok(await visitor.guest.rpc('list_businesses')).length, 0);
  ok(await admin.rpc('admin_set_partner', { p_id: hotel.id, p_status: 'approved' }));
  const [shown] = ok(await visitor.guest.rpc('list_businesses'));
  assert.equal(shown.km, 3);
  assert.equal((await api(null, 'POST', `/api/partners/${hotel.id}/view`)).status, 204);
  assert.ok(table);
});

test('a visit never goes over 7 people', async () => {
  const slot = await newSlot(100);
  ok(await visitor.a.rpc('create_booking', booking(slot, { p_people: 5, p_group: 'family' })));
  refused(await visitor.b.rpc('create_booking', booking(slot, { p_people: 3 })), /Not enough places/);
  const same = await Promise.all([visitor.b, visitor.c, visitor.d].map((who) => who.rpc('create_booking', booking(slot))));
  assert.equal(same.filter((result) => !result.error).length, 1, 'only one group of 2 fits');
  for (const wrong of [{ p_people: 8 }, { p_people: 0 }, { p_people: -3 }, { p_group: 'couple', p_people: 3 }, { p_mode: 'free' }, { p_phone: '<b>' }]) {
    assert.ok((await visitor.d.rpc('create_booking', booking(await newSlot(101), wrong))).error, JSON.stringify(wrong));
  }
  refused(await visitor.guest.rpc('create_booking', booking(slot)));
  assert.ok((await visitor.admin.from('slots').update({ capacity: 8 }).eq('id', slot)).error, 'even an administrator is limited to 7');
  refused(await visitor.admin.from('slots').update({ capacity: 6 }).eq('id', slot), /already booked/);
  const alone = await newSlot(102);
  ok(await visitor.a.rpc('create_booking', booking(alone, { p_people: 1, p_group: 'solo', p_mode: 'private' })));
  refused(await visitor.b.rpc('create_booking', booking(alone, { p_people: 1, p_group: 'solo' })), /Not enough places/);
});

test('prices rise with other travellers, more for a private visit, and fall for groups', async () => {
  const quote = async (people, mode) => ok(await visitor.guest.rpc('quote', { p_place: place.id, p_people: people, p_mode: mode }));
  assert.deepEqual([await quote(1, 'shared'), await quote(1, 'private'), await quote(4, 'shared'), await quote(7, 'private')], [5500, 7000, 20900, 44100]);
  assert.equal(await quote(8, 'shared'), null);
});

test('cancelling up to 5 hours before, refund, waiting list and accepted offer', async () => {
  const { a, b, c, admin } = visitor;
  const soon = await newSlot(3);
  const late = ok(await a.rpc('create_booking', booking(soon)));
  refused(await a.rpc('cancel_booking', { p_id: late.id }), /5 hours/);

  const slot = await newSlot(50);
  const full = ok(await a.rpc('create_booking', booking(slot, { p_people: 7, p_group: 'family' })));
  refused(await b.rpc('create_booking', booking(slot)), /Not enough/);
  ok(await b.rpc('join_waitlist', booking(slot, { p_people: 6 })));
  ok(await c.rpc('join_waitlist', booking(slot, { p_people: 2 })));
  refused(await b.rpc('join_waitlist', booking(slot)), /already on the waiting list/);
  refused(await a.rpc('admin_set_payment', { p_id: full.id, p_status: 'paid' }));
  ok(await admin.rpc('admin_set_payment', { p_id: full.id, p_status: 'paid' }));
  assert.equal(ok(await a.rpc('cancel_booking', { p_id: full.id })).refund, true);
  refused(await a.rpc('cancel_booking', { p_id: full.id }), /already cancelled/);

  const [offer] = ok(await b.rpc('my_bookings')).waitlist;
  assert.equal(offer.status, 'offered');
  assert.equal(ok(await c.rpc('my_bookings')).waitlist[0].status, 'waiting', 'only 1 place is left: a group of 2 keeps waiting');
  refused(await c.rpc('create_booking', booking(slot)), /Not enough/);
  refused(await c.rpc('accept_offer', { p_id: offer.id }), /not found/);
  assert.ok(ok(await b.from('notifications').select('kind')).some((note) => note.kind === 'place_free'));
  ok(await b.rpc('accept_offer', { p_id: offer.id }));
  refused(await b.rpc('accept_offer', { p_id: offer.id }), /offer has ended/);
  assert.equal(ok(await b.rpc('my_bookings')).bookings.find((item) => item.people === 6).status, 'confirmed');

  const count = ok(await admin.rpc('admin_cancel_slot', { p_id: slot }));
  assert.equal(count, 1);
  await api(b, 'POST', '/api/emails');
  const box = await (await fetch(`${BASE}/local/mail`)).text();
  assert.ok(!box.includes('Confirmez votre adresse e-mail'), 'no email when an account is created');
  assert.ok(!/Votre (visite|réservation)|Une place/.test(box), 'emails are only for forgotten passwords');
});

test('booking a partner: only its owner answers, nobody else sees it', async () => {
  const { a, b, partner, guest, admin } = visitor;
  const mine = ok(await partner.from('businesses').select('id').order('id'));
  const id = mine[0].id;
  const day = (add) => new Date(Date.now() + add * 86400000).toISOString().slice(0, 10);
  const ask = (extra = {}) => ({ p_business: id, p_date: day(5), p_people: 3, p_phone: '+237699000000', p_note: '<b>window</b>', ...extra });
  const before = ok(await admin.rpc('admin_lists')).partners.find((item) => item.id === id).status;
  ok(await admin.rpc('admin_set_partner', { p_id: id, p_status: 'pending' }));
  refused(await a.rpc('request_business', ask()), /not found/);
  ok(await admin.rpc('admin_set_partner', { p_id: id, p_status: 'approved' }));

  assert.ok((await guest.rpc('request_business', ask())).error, 'an account is needed');
  refused(await partner.rpc('request_business', ask()), /your own/);
  refused(await a.rpc('request_business', ask({ p_people: 8 })), /1 to 7/);
  refused(await a.rpc('request_business', ask({ p_date: day(-3) })), /date/);
  refused(await a.rpc('request_business', ask({ p_phone: 'abc' })), /Phone/);
  const request = ok(await a.rpc('request_business', ask()));
  refused(await a.rpc('request_business', ask()), /already have a booking/);

  assert.ok((await a.from('business_bookings').select('*')).error, 'the table is closed');
  assert.deepEqual(ok(await b.rpc('business_requests', { p_business: id })), []);
  refused(await a.rpc('answer_request', { p_id: request, p_status: 'confirmed' }), /not found/);
  refused(await b.rpc('cancel_request', { p_id: request }), /not found/);
  assert.equal(ok(await b.rpc('my_bookings')).businesses.length, 0);

  const [seen] = ok(await partner.rpc('business_requests', { p_business: id }));
  assert.deepEqual([seen.id, seen.people, seen.status], [request, 3, 'pending']);
  ok(await partner.rpc('answer_request', { p_id: request, p_status: 'confirmed' }));
  assert.equal(ok(await a.rpc('my_bookings')).businesses[0].status, 'confirmed');
  assert.ok(ok(await a.from('notifications').select('kind')).some((note) => note.kind === 'business_confirmed'));
  assert.equal(ok(await admin.rpc('admin_lists')).business_bookings.length, 1);
  ok(await a.rpc('cancel_request', { p_id: request }));
  refused(await partner.rpc('answer_request', { p_id: request, p_status: 'confirmed' }), /no longer/);
  ok(await admin.rpc('admin_set_partner', { p_id: id, p_status: before }));
});

test('a partner who is a guide joins the list of guides, and stays out of use until approved', async () => {
  ok(await visitor.partner.from('businesses').insert({ user_id: visitor.partner.me.user.id, business_name: 'Guide Moussa', type: 'Guide' }).then(({ error }) => ({ data: 1, error })));
  const find = async () => ok(await visitor.admin.from('guides').select('*')).find((item) => item.name === 'Guide Moussa');
  const guide = await find();
  assert.equal(guide.active, false);
  ok(await visitor.admin.rpc('admin_set_partner', { p_id: guide.business_id, p_status: 'approved' }));
  assert.equal((await find()).active, true);
  ok(await visitor.partner.rpc('save_comment', { p_body: 'Avis d’un guide', p_rating: 4 }));
  assert.ok((await visitor.partner.from('guides').update({ active: true }).gt('id', 0).select()).data?.length !== 1, 'only the administrator changes guides');
  assert.ok((await visitor.partner.from('email_outbox').select('*')).error, 'names and addresses stay private');
  ok(await visitor.admin.rpc('admin_set_partner', { p_id: guide.business_id, p_status: 'rejected' }));
  assert.equal((await find()).active, false);
});

test('the administrator is told about every change, and nobody else', async () => {
  const { a, partner, guest, admin } = visitor;
  const last = async (table, action) => ok(await admin.from('admin_alerts').select('*').order('id', { ascending: false })).find((item) => item.table_name === table && item.action === action);
  const told = await account('told@test.cm');
  const joined = await last('profiles', 'insert');
  assert.deepEqual([joined.source, joined.actor, joined.seen_at], ['signup', null, null]);
  ok(await a.from('profiles').update({ phone: '+237655555555' }).eq('id', a.me.user.id).select());
  const changed = await last('profiles', 'update');
  assert.deepEqual([changed.source, changed.actor_id, changed.changes], ['site', a.me.user.id, { phone: null }], 'the new number itself is not copied');
  ok(await told.rpc('save_comment', { p_body: 'Alerte', p_rating: 4 }));
  assert.match((await last('comments', 'insert')).label, /4\/5 · Alerte/);
  for (const who of [a, partner, guest]) {
    const { data, error } = await who.from('admin_alerts').select('*');
    assert.ok(error || data.length === 0, 'closed to everybody else');
    const marked = await who.from('admin_alerts').update({ seen_at: new Date().toISOString() }).eq('id', joined.id).select();
    assert.ok(marked.error || marked.data.length === 0);
  }
  assert.ok((await admin.from('admin_alerts').update({ label: 'x' }).eq('id', joined.id)).error, 'an alert cannot be rewritten');
  assert.equal(ok(await admin.from('admin_alerts').update({ seen_at: new Date().toISOString() }).eq('id', joined.id).select('id')).length, 1);
});

test('deleting your own account removes everything, and only yours', async () => {
  const leaving = await account('leaving@test.cm');
  ok(await leaving.rpc('save_comment', { p_body: 'Je pars', p_rating: 5 }));
  assert.ok((await connect().rpc('delete_my_account')).error, 'a guest cannot call it');
  assert.ok((await visitor.admin.rpc('delete_my_account')).error, 'the administrator stays');
  ok(await leaving.rpc('delete_my_account'));
  const people = Object.values(ok(await visitor.admin.rpc('admin_lists'))).filter(Array.isArray).flat();
  assert.ok(!people.some((one) => one.id === leaving.me.user.id));
  assert.ok(people.some((one) => one.id === visitor.a.me.user.id));
  assert.equal(ok(await visitor.admin.from('comments').select('id').eq('user_id', leaving.me.user.id)).length, 0);
  await account('leaving@test.cm');
});

test('a new name reaches the profile and the Authentication page', async () => {
  const { a } = visitor;
  const { data: { user } } = await a.auth.getUser();
  const before = ok(await a.from('profiles').select('full_name,phone').eq('id', user.id).single());
  ok(await a.from('profiles').update({ full_name: 'Lionel New', phone: null }).eq('id', user.id).select('id').single());
  const meta = (await a.auth.getUser()).data.user.user_metadata;
  assert.deepEqual([meta.full_name, meta.phone], ['Lionel New', '']);
  ok(await a.from('profiles').update(before).eq('id', user.id).select('id').single());
  assert.equal((await a.auth.getUser()).data.user.user_metadata.full_name, before.full_name);
  // A partner's businesses follow too, never the ID card number.
  const { partner } = visitor;
  const seen = async () => (await partner.auth.getUser()).data.user.user_metadata;
  const [business] = ok(await partner.from('businesses').select('id,business_name').order('id').limit(1));
  ok(await partner.from('businesses').update({ business_name: 'Hotel Renamed' }).eq('id', business.id).select('id').single());
  const copy = await seen();
  assert.ok(copy.businesses.some((one) => one.name === 'Hotel Renamed'));
  assert.equal(copy.account_type, 'partenaire');
  assert.deepEqual(Object.keys(copy).filter((key) => /card|identity/i.test(key)), []);
  ok(await partner.from('businesses').update({ business_name: business.business_name }).eq('id', business.id).select('id').single());
  assert.ok((await a.schema('private').rpc('account_copy', { p_user: user.id })).error);
});

test('three kinds of account: user, guide and partner', async () => {
  const guide = await account('guide@test.cm', { role: 'partner', businesses: [{ name: 'Paul Guide', type: 'Guide' }] });
  await account('both@test.cm', { role: 'partner', businesses: [{ name: 'Paul Tours', type: 'Guide' }, { name: 'Hotel Paul', type: 'Hotel' }] });
  const { users } = ok(await visitor.admin.rpc('admin_lists'));
  const kind = (email) => users.find((one) => one.email === email).kind;
  assert.deepEqual([kind('guide@test.cm'), kind('both@test.cm'), kind('told@test.cm')], ['guide', 'partner', 'tourist']);
  assert.ok((await guide.schema('private').rpc('account_kind', { p_user: guide.me.user.id, p_role: 'admin' })).error);
  // The comments, their answers and the admin page all say who is speaking.
  const id = ok(await guide.rpc('save_comment', { p_body: 'Said by a guide', p_rating: 5 }));
  const [said] = ok(await visitor.guest.rpc('list_comments', { p_id: id }));
  assert.equal(said.role, 'guide');
  const { reviews } = ok(await visitor.admin.rpc('admin_lists'));
  assert.equal(reviews.find((one) => one.id === id).user_kind, 'guide');
  ok(await guide.from('comments').delete().eq('id', id));
});

test('comments: one thumb each, answers, delete only your own', async () => {
  const { a, b, partner, guest, admin } = visitor;
  const id = ok(await a.rpc('save_comment', { p_body: '<img src=x onerror=alert(1)>', p_rating: 5 }));
  const thumb = async (value) => ok(await b.rpc('set_thumb', { p_comment: id, p_value: value }));
  assert.deepEqual(await thumb(1), { likes: 1, dislikes: 0, my_thumb: 1 });
  assert.deepEqual(await thumb(-1), { likes: 0, dislikes: 1, my_thumb: -1 }, 'the other thumb replaces the first');
  assert.deepEqual(await thumb(-1), { likes: 0, dislikes: 0, my_thumb: 0 });
  refused(await b.rpc('set_thumb', { p_comment: id, p_value: 50 }), /not valid/);
  refused(await guest.rpc('set_thumb', { p_comment: id, p_value: 1 }));
  assert.ok((await b.from('comment_likes').insert({ comment_id: id, user_id: a.me.user.id })).error, 'no thumb in the name of someone else');
  const answer = ok(await partner.rpc('reply_comment', { p_comment: id, p_body: ' Merci ! ' }));
  refused(await guest.rpc('reply_comment', { p_comment: id, p_body: 'x' }));
  refused(await b.rpc('reply_comment', { p_comment: id, p_body: '  ' }), /write a comment/);
  refused(await b.rpc('reply_comment', { p_comment: answer, p_body: 'x' }), /not found/);
  refused(await b.from('comments').delete().eq('id', answer).select());
  const [withAnswer] = ok(await guest.rpc('list_comments', { p_id: id }));
  assert.deepEqual([withAnswer.replies.length, withAnswer.replies[0].body, withAnswer.replies[0].role], [1, 'Merci !', 'partner']);
  assert.ok(!ok(await guest.rpc('list_comments')).some((item) => item.id === answer), 'an answer is not a comment of its own');
  refused(await guest.rpc('save_comment', { p_body: 'x' }));
  refused(await b.from('comments').delete().eq('id', id).select());
  ok(await partner.rpc('save_comment', { p_body: 'Bienvenue !' }));
  const [hotel] = ok(await partner.from('businesses').select('id').order('id'));
  if (hotel) refused(await partner.rpc('save_comment', { p_body: 'Top', p_rating: 5, p_business: hotel.id }), /own business|not found/);
  const list = ok(await guest.rpc('list_comments', { p_id: id }));
  assert.deepEqual([list[0].author, list[0].mine], ['Marie K.', false]);
  assert.ok(!JSON.stringify(ok(await guest.rpc('list_comments'))).includes('@test.cm'), 'no email address is public');
  for (let i = 0; i < 9; i++) ok(await a.rpc('save_comment', { p_body: `n${i}` }));
  refused(await a.rpc('save_comment', { p_body: 'too many' }), /many comments/);
  assert.equal(ok(await admin.from('comments').delete().eq('id', id).select()).length, 1);
});

test('pictures: only real images, only in your own folder', async () => {
  const id = visitor.a.me.user.id;
  const put = (who, name, body = JPEG, type = 'image/jpeg') => who.storage.from('media').upload(name, new Blob([body], { type }), { contentType: type });
  ok(await put(visitor.a, `avatars/${id}/me.jpg`));
  ok(await visitor.a.from('profiles').update({ avatar: `avatars/${id}/me.jpg` }).eq('id', id));
  for (const [who, name] of [[visitor.b, `avatars/${id}/x.jpg`], [visitor.a, 'places/x.jpg'], [visitor.a, `business/${id}/x.jpg`], [visitor.guest, `avatars/${id}/y.jpg`], [visitor.a, `avatars/${id}/../../places/x.jpg`]]) {
    assert.ok((await put(who, name)).error, name);
  }
  assert.ok((await put(visitor.a, `avatars/${id}/x.svg`, '<svg onload="alert(1)"/>', 'image/svg+xml')).error);
  assert.ok((await put(visitor.a, `avatars/${id}/x.jpg`, '<script>', 'image/jpeg')).error);
  assert.ok((await visitor.b.from('profiles').update({ avatar: `avatars/${id}/me.jpg` }).eq('id', visitor.b.me.user.id)).error);
  assert.equal((await fetch(`${BASE}/supabase/storage/v1/object/public/media/avatars/${id}/me.jpg`)).headers.get('content-type'), 'image/jpeg');
});

test('SQL injection attempts are treated as plain text', async () => {
  const bad = "x'); drop table public.places; --";
  ok(await visitor.b.rpc('save_comment', { p_body: bad }));
  refused(await visitor.guest.from('photos').select('*').eq('author', bad));
  assert.ok((await visitor.guest.from('photos').select('id); drop table places')).error);
  assert.ok((await visitor.guest.from('photos').select('*').order('id; drop table places')).error);
  assert.equal(ok(await visitor.guest.rpc('list_places')).length, 9);
});

test('the server: other websites, private files, headers and secrets', async () => {
  assert.equal((await api(null, 'POST', '/api/chat', { message: 'x' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await api(null, 'GET', '/api/jobs')).status, 404);
  assert.equal((await api(null, 'POST', '/api/emails')).status, 401);
  const forged = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: visitor.a.me.user.id, role: 'service_role', exp: 9e9 })).toString('base64url')}.`;
  assert.equal((await api(null, 'GET', '/api/identity', null, { Authorization: `Bearer ${forged}` })).status, 401);
  for (const url of ['/../backend/.env', '/%2e%2e/backend/data/secret.key', '/backend/server.js', '/supabase/schema.sql', '/js/lib/../../../backend/package.json']) {
    assert.equal((await fetch(BASE + url)).status, 404, url);
  }
  const home = await fetch(`${BASE}/visit.html`);
  assert.match(home.headers.get('content-security-policy'), /script-src 'self';/);
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  const env = await (await fetch(`${BASE}/js/lib/env.js`)).text();
  assert.match(env, /local-public-key/);
  assert.doesNotMatch(env, /secret|service/i);
  assert.equal((await fetch(`${BASE}/visitbertoua.html?tab=register&role=partner`, { redirect: 'manual' })).headers.get('location'), '/signup.html?role=partner');
});

test('the assistant answers from the website’s content', async () => {
  assert.equal((await api(null, 'POST', '/api/chat', { message: 'Bonjour' })).status, 401, 'an account is needed');
  const { access_token: token } = (await visitor.a.auth.getSession()).data.session;
  const ask = async (message, lang) => (await api(null, 'POST', '/api/chat', { message, lang }, { Authorization: `Bearer ${token}` })).data.answer;
  assert.match(await ask('Quelle est l’histoire de Doumé ?', 'fr'), /Allemands/);
  assert.match(await ask('Can I cancel my booking?', 'en'), /5 hours/);
  assert.match(await ask('Où dormir ?', 'fr'), /Hotel One|adresse de ce type/);
});

test('files with a fingerprint reach the visitors unchanged', () => {
  const { execFileSync } = require('node:child_process');
  const { createHash } = require('node:crypto');
  const root = path.join(__dirname, '../..');
  let checked = 0;
  for (const page of fs.readdirSync(path.join(root, 'frontend')).filter((name) => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, 'frontend', page), 'utf8');
    for (const [, address, wanted] of html.matchAll(/(?:href|src)="([^"]+)"\s+integrity="sha256-([^"]+)"/g)) {
      const file = `frontend/${address.split('?')[0]}`;
      assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('base64'), wanted, `${page}: ${file}`);
      // Git must not change the line ends, or browsers refuse the file online.
      assert.match(execFileSync('git', ['check-attr', 'text', '--', file], { cwd: root, encoding: 'utf8' }), /text: unset/);
      checked += 1;
    }
  }
  assert.ok(checked >= 6);
});

test('Vercel uses the same security headers as this server', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '../../vercel.json'), 'utf8'));
  const headers = Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key.toLowerCase(), value]));
  const { policy } = require('../src/config');
  assert.equal(headers['content-security-policy'].replace(' https://*.supabase.co', ''), policy);
  assert.equal(headers['x-frame-options'], 'DENY');
});
