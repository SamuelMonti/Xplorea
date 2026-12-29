// Copies the accounts, businesses, ID cards, pictures and bookings kept on this computer (data/pg) to Supabase.
// Usage: node scripts/move-to-supabase.js <copy of the data/pg folder>
// It can be run again: an address that already exists in Supabase is left as it is. Nothing is deleted here.
const crypto = require('node:crypto');
const path = require('node:path');

process.loadEnvFile(path.join(__dirname, '../.env'));
const config = require('../src/config');
const { asServer, asVisitor, unwrap } = require('../src/supabase');

// Our passwords are stored as scrypt(password, salt). Supabase accepts the same calculation in Firebase's form,
// where the result encrypts a fixed key: the password itself is never known, and stays the same for the person.
const signer = crypto.randomBytes(64);
function passwordHash(stored) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  const cipher = crypto.createCipheriv('aes-256-ctr', key.subarray(0, 32), Buffer.alloc(16));
  const hash = Buffer.concat([cipher.update(signer), cipher.final()]);
  return `$fbscrypt$v=1,n=14,r=8,p=1,sk=${signer.toString('base64')}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

async function tryPassword() {
  const password = `Test-${crypto.randomBytes(9).toString('base64url')}`;
  const email = `test-${crypto.randomBytes(5).toString('hex')}@example.com`;
  const salt = crypto.randomBytes(16);
  const stored = `${salt.toString('hex')}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
  const { user } = unwrap(await asServer().auth.admin.createUser({ email, email_confirm: true, password_hash: passwordHash(stored) }));
  try {
    const good = await asVisitor().auth.signInWithPassword({ email, password });
    const wrong = await asVisitor().auth.signInWithPassword({ email, password: `${password}x` });
    if (good.error || !wrong.error) throw new Error(`Passwords cannot be moved: ${good.error?.message || 'a wrong password was accepted'}`);
  } finally {
    unwrap(await asServer().auth.admin.deleteUser(user.id));
  }
}

(async () => {
  if (config.isLocal) throw new Error('Fill the three SUPABASE lines in .env first.');
  await tryPassword();
  console.log('Passwords: the same ones will keep working.');
  if (!process.argv[2]) return;

  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create(process.argv[2]);
  const read = async (sql, values) => (await db.query(sql, values)).rows;
  const server = asServer();
  const short = (email) => email.replace(/^(.{3}).*@/, '$1***@');
  const { users: known } = unwrap(await server.auth.admin.listUsers({ perPage: 1000 }));
  const emails = new Set(known.map((user) => user.email));

  for (const user of await read('select u.*, p.full_name, p.phone, p.role, p.lang, p.avatar, p.created_at as joined from auth.users u join profiles p on p.id = u.id order by u.created_at')) {
    if (emails.has(user.email)) { console.log(`${short(user.email)}: already in Supabase, left as it is`); continue; }
    unwrap(await server.auth.admin.createUser({
      id: user.id, email: user.email, password_hash: passwordHash(user.password), email_confirm: Boolean(user.email_confirmed_at),
      user_metadata: { full_name: user.full_name, phone: user.phone || '', lang: user.lang }
    }));
    let avatar = null;
    if (user.avatar) {
      const [file] = await read("select mime, data from storage.objects where bucket_id = 'media' and name = $1", [user.avatar]);
      if (file) { unwrap(await server.storage.from('media').upload(user.avatar, Buffer.from(file.data), { contentType: file.mime, upsert: true })); avatar = user.avatar; }
    }
    unwrap(await server.from('profiles').update({ role: user.role, avatar, created_at: user.joined }).eq('id', user.id));

    for (const { id: _, ...business } of await read('select * from businesses where user_id = $1 order by id', [user.id])) unwrap(await server.from('businesses').insert(business));
    for (const card of await read('select * from partner_ids where user_id = $1', [user.id])) unwrap(await server.from('partner_ids').insert(card));
    let visits = 0;
    for (const { slug, starts_at: startsAt, id: _, slot_id: __, ...booking } of await read('select b.*, s.starts_at, p.slug from bookings b join slots s on s.id = b.slot_id join places p on p.id = s.place_id where b.user_id = $1', [user.id])) {
      const place = unwrap(await server.from('places').select('id').eq('slug', slug).single());
      const slot = unwrap(await server.from('slots').select('id').eq('place_id', place.id).eq('starts_at', startsAt.toISOString()).maybeSingle());
      if (!slot) { console.log(`  a booking for ${slug} was not moved: this date does not exist in Supabase`); continue; }
      unwrap(await server.from('bookings').insert({ ...booking, slot_id: slot.id }));
      visits++;
    }
    console.log(`${short(user.email)}: moved (${user.role}${avatar ? ', picture' : ''}, bookings: ${visits}${user.email_confirmed_at ? '' : ', address not confirmed yet'})`);
  }
  await db.close();
})().catch((error) => { console.error(`Stopped: ${error.message}`); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 300));
