// The administrator account, and accounts brought over from the first version of the site.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { asServer, asVisitor, unwrap } = require('./supabase');
const config = require('./config');

const newPassword = () => crypto.randomBytes(9).toString('base64url');

async function createUser(email, password, data) {
  return unwrap(await asServer().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: data })).user;
}

// Creates the administrator, or gives the existing one a new password.
async function resetAdmin(password = newPassword()) {
  const [admin] = unwrap(await asServer().from('profiles').select('id').eq('role', 'admin').order('created_at').limit(1));
  if (admin) {
    const { user } = unwrap(await asServer().auth.admin.updateUserById(admin.id, { password }));
    return { email: user.email, password };
  }
  const email = (process.env.ADMIN_EMAIL || 'admin@visitbertoua.local').trim().toLowerCase();
  let user;
  try {
    user = await createUser(email, password, { full_name: 'Administrator' });
  } catch (error) {
    // The address already has an account: it becomes the administrator, with the new password.
    if (error.cause?.code !== 'email_exists') throw error;
    for (let page = 1; !user; page++) {
      const { users } = unwrap(await asServer().auth.admin.listUsers({ page, perPage: 1000 }));
      if (!users.length) throw error;
      user = users.find((one) => one.email?.toLowerCase() === email);
    }
    unwrap(await asServer().auth.admin.updateUserById(user.id, { password, email_confirm: true }));
  }
  unwrap(await asServer().from('profiles').update({ role: 'admin' }).eq('id', user.id));
  return { email, password };
}

// Old passwords cannot be moved: people choose a new one with "Forgot password".
async function importOldAccounts(file) {
  const { DatabaseSync } = require('node:sqlite');
  const old = new DatabaseSync(file, { readOnly: true });
  const done = [];
  try {
    for (const user of old.prepare("SELECT * FROM users WHERE role <> 'admin' ORDER BY id").all()) {
      let created;
      try {
        created = await createUser(user.email, crypto.randomBytes(24).toString('base64url'), { full_name: user.name, role: user.role });
      } catch (error) {
        console.error(`  ${user.name}: not imported (${error.message})`);
        continue;
      }
      if (user.id_card) unwrap(await asServer().from('partner_ids').insert({ user_id: created.id, id_card: user.id_card, fingerprint: user.id_card_fingerprint }));
      const businesses = old.prepare('SELECT * FROM partners WHERE user_id = ? ORDER BY id').all(user.id);
      for (const { id, user_id: _, image_url: image, ...business } of businesses) {
        unwrap(await asServer().from('businesses').insert({
          ...business, type: business.type || 'Other', user_id: created.id, image_url: image?.startsWith('https://') ? image : null,
          price: business.price === null ? null : Math.round(business.price)
        }));
      }
      done.push({ name: user.name, businesses: businesses.length });
    }
  } finally {
    old.close();
  }
  return done;
}

async function firstStart(site) {
  const [admin] = unwrap(await asServer().from('profiles').select('id').eq('role', 'admin').limit(1));
  if (admin) return;
  const old = path.join(__dirname, '../data/visitbertoua.db');
  if (!process.env.DATA_DIR && fs.existsSync(old)) {
    for (const { name, businesses } of await importOldAccounts(old)) console.log(`  Account brought over: ${name} (businesses: ${businesses})`);
  }
  const { email, password } = await resetAdmin(process.env.ADMIN_PASSWORD || undefined);
  console.log(`\n  Administrator account created\n    Email:    ${email}\n    Password: ${process.env.ADMIN_PASSWORD ? '(the one in your .env file)' : password}`);
  if (!config.isLocal && !email.endsWith('.local')) {
    // The administrator also gets a link by email, to choose their own password.
    const { error } = await asVisitor().auth.resetPasswordForEmail(email, { redirectTo: `${site}/login.html` });
    console.log(error ? `    Email not sent: ${error.message}` : '    A link to choose your own password was sent to this address.');
  }
  if (!process.env.ADMIN_PASSWORD) console.log('    Write it down: it is shown only once. (npm run reset-admin makes a new one)');
}

module.exports = { resetAdmin, importOldAccounts, firstStart };
