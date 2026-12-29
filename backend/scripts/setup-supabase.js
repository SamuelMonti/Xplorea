// regler-supabase.bat : règle l'envoi des e-mails et la connexion dans Supabase, d'après backend/.env.
// La confirmation des comptes par e-mail reste toujours activée.
// Seuls les réglages écrits ici changent. Les mots de passe ne sont jamais affichés.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.loadEnvFile(path.join(__dirname, '../.env'));
const config = require('../src/config');
const value = (name) => (process.env[name] || '').trim();
const text = (one) => JSON.stringify(one);

const ref = /^https:\/\/([a-z0-9]+)\.supabase\.co$/.exec(config.url)?.[1];
if (!ref) { console.log('\n  [A FAIRE] Remplissez les trois lignes SUPABASE dans backend/.env.\n'); process.exit(1); }

const resendDomain = /<([^>]+)>|(\S+@\S+)/.exec(value('EMAIL_FROM'));
const reachesEveryone = config.mailer === 'gmail' || Boolean(config.mailer && resendDomain);
const smtp = config.mailer === 'gmail'
  ? { host: 'smtp.gmail.com', user: value('GMAIL_USER'), from: value('GMAIL_USER'), pass: value('GMAIL_APP_PASSWORD').replace(/\s/g, '') }
  : config.mailer === 'resend'
    ? { host: 'smtp.resend.com', user: 'resend', from: resendDomain ? resendDomain[1] || resendDomain[2] : 'onboarding@resend.dev', pass: value('RESEND_API_KEY') } : null;
if (!smtp) { console.log('\n  [A FAIRE] Remplissez les deux lignes GMAIL dans backend/.env, enregistrez (Ctrl + S), puis relancez.\n'); process.exit(1); }
const site = config.siteUrl || 'http://localhost:3000';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'xplorea-'));
let done;
try {
  fs.mkdirSync(path.join(folder, 'supabase/emails'), { recursive: true });
  for (const file of ['1-confirmation.html', '2-mot-de-passe.html']) fs.copyFileSync(path.join(__dirname, '../../supabase/emails', file), path.join(folder, 'supabase/emails', file));
  fs.writeFileSync(path.join(folder, 'supabase/config.toml'), `
project_id = "xplorea"
[auth]
site_url = ${text(site)}
additional_redirect_urls = ${text([...new Set(['http://localhost:3000/**', `${site}/**`])])}
[auth.rate_limit]
email_sent = 30
[auth.email]
enable_confirmations = true
[auth.email.smtp]
enabled = true
host = ${text(smtp.host)}
port = 587
user = ${text(smtp.user)}
pass = "env(XPLOREA_SMTP_PASS)"
admin_email = ${text(smtp.from)}
sender_name = "Xplorea"
[auth.email.template.confirmation]
subject = "Xplorea : confirmez votre adresse / confirm your address"
content_path = "./supabase/emails/1-confirmation.html"
[auth.email.template.recovery]
subject = "Xplorea : nouveau mot de passe / new password"
content_path = "./supabase/emails/2-mot-de-passe.html"
`);
  const show = process.argv.includes('--voir');
  done = spawnSync(`npx --yes supabase config ${show ? 'diff' : 'push --yes'} --remote=${ref} --workdir "${folder}"`, {
    shell: true, encoding: 'utf8', timeout: 100_000, env: { ...process.env, XPLOREA_SMTP_PASS: smtp.pass }
  });
} finally {
  fs.rmSync(folder, { recursive: true, force: true });
}
let output = `${done.stdout || ''}${done.stderr || ''}`;
output = output.replaceAll(smtp.pass, '***');
if (done.status !== 0 || process.argv.includes('--voir')) console.log(output);
if (done.status !== 0) {
  console.log(/access token|login|unauthorized/i.test(output) ? '\n  [A FAIRE] Connectez-vous d’abord : tapez  npx supabase login\n' : '\n  [ERREUR] Les réglages n’ont pas été envoyés.\n');
  process.exit(1);
}
if (!process.argv.includes('--voir')) {
  console.log(`\n  [OK] Réglages envoyés à Supabase.\n  E-mails : ${config.mailer === 'gmail' ? 'Gmail' : config.mailer === 'resend' ? 'Resend' : 'aucun service'}`);
  console.log(reachesEveryone ? '  Chaque nouveau compte est confirmé par un lien reçu par e-mail.\n'
    : '  ATTENTION : sans domaine, Resend n’écrit qu’à VOTRE adresse. Pour écrire à tout le monde, remplissez les deux lignes GMAIL dans backend/.env, puis relancez regler-supabase.bat.\n');
}
