// npm run check (ou verifier-supabase.bat) : dit ce qui est prêt et ce qu'il reste à faire. N'affiche jamais une clé.
const fs = require('node:fs');
const path = require('node:path');

const envFile = path.join(__dirname, '../.env');
if (!process.env.SKIP_ENV_FILE && fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { createClient } = require('@supabase/supabase-js');

let bad = 0;
const ok = (text) => console.log(`  [OK]      ${text}`);
const todo = (text, help) => { bad++; console.log(`  [A FAIRE] ${text}\n            -> ${help}`); };
const value = (name) => (process.env[name] || '').trim();

(async () => {
  console.log('\n  Vérification de Supabase\n');
  const url = value('SUPABASE_URL').replace(/\/(rest\/v1\/?)?$/, '');
  const publicKey = value('SUPABASE_PUBLISHABLE_KEY');
  const secretKey = value('SUPABASE_SECRET_KEY');

  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !/^http:\/\/localhost:/.test(url)) todo('Adresse du projet', 'dans backend/.env, SUPABASE_URL doit ressembler à https://xxxx.supabase.co');
  if (!publicKey) todo('Clé publique', 'dans backend/.env, remplissez SUPABASE_PUBLISHABLE_KEY (commence par sb_publishable_)');
  if (!secretKey) todo('Clé secrète', 'dans backend/.env, remplissez SUPABASE_SECRET_KEY (commence par sb_secret_)');
  if (publicKey.startsWith('sb_secret_') || secretKey.startsWith('sb_publishable_')) todo('Clés inversées', 'échangez les deux clés dans backend/.env');
  if (bad) return;

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const server = createClient(url, secretKey, options);
  const visitor = createClient(url, publicKey, options);

  const settings = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: publicKey } }).catch(() => null);
  if (!settings) return todo('Connexion à Supabase', 'vérifiez votre connexion Internet et SUPABASE_URL ; un projet gratuit en pause se réveille depuis supabase.com');
  if (settings.status === 401 || settings.status === 403) return todo('Clé publique refusée', 'recopiez-la depuis Settings > API Keys');
  ok('Connexion au projet');

  const admins = await server.from('profiles').select('id').eq('role', 'admin');
  if (admins.status === 401 || admins.status === 403) return todo('Clé secrète refusée', 'recopiez-la depuis Settings > API Keys');
  if (admins.error) return todo('Tables absentes', `SQL Editor : collez et exécutez supabase/schema.sql (${admins.error.message})`);
  ok('Tables créées');

  const count = async (table) => { const { data } = await server.from(table).select('id').limit(1000); return data?.length || 0; };
  const [places, people, businesses] = await Promise.all(['places', 'profiles', 'businesses'].map(count));
  if (places) ok(`Lieux : ${places}`);
  else todo('Aucun lieu', 'SQL Editor : collez et exécutez supabase/seed.sql');

  const spy = await visitor.from('profiles').select('id').limit(1);
  if (spy.error || !spy.data.length) ok('Un visiteur ne peut pas lire les comptes');
  else todo('Les comptes sont lisibles par tous !', 'exécutez de nouveau supabase/schema.sql');

  const bucket = await server.storage.getBucket('media');
  if (bucket.error) todo('Dossier des photos', 'exécutez de nouveau supabase/schema.sql');
  else ok('Dossier des photos');

  const auth = settings.ok ? await settings.json() : null;
  if (auth?.disable_signup) todo('Inscriptions fermées', 'Authentication > Sign In / Providers : autorisez les nouvelles inscriptions');
  if (auth?.mailer_autoconfirm) todo('Les comptes ne sont pas confirmés par e-mail', 'Authentication > Sign In / Providers > Email : activez « Confirm email »');
  else if (auth) ok('Chaque compte est confirmé par e-mail');

  if (admins.data.length) ok('Administrateur créé');
  else todo('Pas encore d’administrateur', 'mettez votre e-mail dans ADMIN_EMAIL (backend/.env), puis lancez start-xplorea.bat');
  console.log(`\n  Dans la base : ${people} compte(s), ${businesses} entreprise(s).`);
  console.log('  À vérifier vous-même : l’envoi des e-mails (SMTP Resend), avec « Mot de passe oublié » sur le site.');
})().catch((error) => { bad++; console.error(`  Erreur : ${error.message}`); }).finally(() => {
  console.log(bad ? '\n  Il reste des points à corriger ci-dessus.\n' : '\n  Tout est prêt.\n');
  process.exitCode = bad ? 1 : 0;
});
