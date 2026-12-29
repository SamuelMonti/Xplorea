// Which Supabase project to use. Without one, a stand-in runs on this computer (src/local).
const { derive } = require('./secrets');

const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const complete = process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SECRET_KEY;
// A half-filled .env still works on this computer. Online, it stops below.
const isLocal = !process.env.SUPABASE_URL || (!complete && !production);
if (isLocal && production) throw new Error('SUPABASE_URL is missing. The local stand-in must never run in production.');
if (!isLocal && !complete) {
  throw new Error('SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY are needed with SUPABASE_URL.');
}
if (/^sb_secret_/.test(process.env.SUPABASE_PUBLISHABLE_KEY || '')) {
  throw new Error('SUPABASE_PUBLISHABLE_KEY holds the secret key. It would be visible to everyone: use the key that starts with sb_publishable_.');
}

const config = {
  production,
  isLocal,
  url: (isLocal ? '' : process.env.SUPABASE_URL).trim().replace(/\/(rest\/v1\/?)?$/, ''),
  publicKey: isLocal ? 'local-public-key' : process.env.SUPABASE_PUBLISHABLE_KEY,
  secretKey: isLocal ? derive('local-service-key').toString('hex') : process.env.SUPABASE_SECRET_KEY,
  siteUrl: (process.env.SITE_URL || '').replace(/\/$/, '')
};

// Who sends the emails: Gmail first, then Resend. Neither: they stay on this computer.
const filled = (...names) => names.every((name) => (process.env[name] || '').trim());
config.mailer = filled('GMAIL_USER', 'GMAIL_APP_PASSWORD') ? 'gmail' : filled('RESEND_API_KEY') ? 'resend' : null;

// The only settings a browser receives. Never add a secret here.
config.browserScript = () => `window.VB_ENV = ${JSON.stringify({ url: config.url, key: config.publicKey, local: isLocal, mailbox: isLocal && !config.mailer })};\n`;

// Only our own script files can run, so text typed by a user cannot turn into code (XSS).
config.policy = [
  "default-src 'self'",
  "script-src 'self'",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' https://router.project-osrm.org${isLocal ? '' : ` ${new URL(config.url).origin}`}`,
  'frame-src https://maps.google.com https://www.google.com',
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"
].join('; ');

module.exports = config;
