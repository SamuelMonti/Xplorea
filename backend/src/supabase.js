const { createClient } = require('@supabase/supabase-js');
const config = require('./config');
const { fail } = require('./validate');

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
let admin;
let visitor;

// Full access, for this server only.
const asServer = () => (admin ??= createClient(config.url, config.secretKey, options));
// The same rights as a visitor who is not signed in.
const asVisitor = () => (visitor ??= createClient(config.url, config.publicKey, options));

function unwrap({ data, error }) {
  if (error) throw Object.assign(new Error(error.message), { cause: error });
  return data;
}

// Checks the access token with Supabase and loads the account.
async function requireUser(req) {
  const token = /^Bearer (\S+)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) fail('Please sign in first.', 401);
  const { data, error } = await asServer().auth.getUser(token);
  // A wrong SUPABASE_SECRET_KEY is our mistake: do not tell a signed-in person to sign in again.
  if (/invalid api key/i.test(error?.message)) throw new Error('SUPABASE_SECRET_KEY is refused by Supabase.');
  if (error || !data.user) fail('Please sign in first.', 401);
  const { session_id: sessionId } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
  const profile = unwrap(await asServer().from('profiles').select('id,full_name,role,lang').eq('id', data.user.id).single());
  return { ...profile, email: data.user.email, sessionId };
}

module.exports = { asServer, asVisitor, unwrap, requireUser };
