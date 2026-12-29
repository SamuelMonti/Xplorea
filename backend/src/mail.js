// Emails, sent with Gmail (GMAIL_USER and GMAIL_APP_PASSWORD) or Resend (RESEND_API_KEY).
// On your own computer without either, they are shown at http://localhost:3000/local/mail instead.
const config = require('./config');

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let keepLocally = null;
// When emails can really leave, a new account must be confirmed with the link sent by email.
const hasMailer = () => Boolean(config.mailer);

let gmail = null;
async function sendWithGmail(to, subject, html) {
  const user = process.env.GMAIL_USER.trim();
  gmail ||= require('nodemailer').createTransport({
    // Port 587, always encrypted: some antivirus programs (Avast) break port 465.
    host: 'smtp.gmail.com', port: 587, requireTLS: true,
    // Google shows the password in four groups: the spaces are not part of it.
    auth: { user, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, '') },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000
  });
  try {
    // An object, not text: an address typed by a visitor can never add other recipients.
    await gmail.sendMail({ from: { name: 'Xplorea', address: user }, to: { name: '', address: to }, subject, html });
  } catch (error) {
    throw Object.assign(new Error(`Gmail: ${error.message}`), { code: error.code, reason: 'email_not_sent' });
  }
}
// Emails are only for new accounts and forgotten passwords, unless BOOKING_EMAILS=yes is set.
const canSend = () => process.env.BOOKING_EMAILS === 'yes' && Boolean(hasMailer() || keepLocally);

async function send(to, subject, html, key) {
  if (!config.mailer) return keepLocally(to, subject, html);
  if (config.mailer === 'gmail') return sendWithGmail(to, subject, html);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    // The same key is never sent twice by Resend, even if we try again.
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    body: JSON.stringify({ from: (process.env.EMAIL_FROM || '').trim() || 'Xplorea <onboarding@resend.dev>', to: [to], subject, html }),
    signal: AbortSignal.timeout(10_000)
  });
  if (response.ok) return;
  const text = (await response.text()).slice(0, 300);
  const reason = /testing emails/i.test(text) ? 'email_test_mode' : 'email_not_sent';
  throw Object.assign(new Error(`Resend answered ${response.status}: ${text}`), { reason });
}

const page = (title, lines, button) => `<!doctype html><body style="margin:0;padding:24px;background:#f8f6ef;font-family:Arial,sans-serif;color:#1d2922">
<div style="max-width:520px;margin:auto;padding:28px;background:#fff;border-radius:14px"><p style="margin:0 0 18px;font-weight:bold;color:#214f3a">Xplorea</p>
<h1 style="margin:0 0 14px;font-size:22px">${escape(title)}</h1>${lines.filter(Boolean).map((line) => `<p style="line-height:1.6">${escape(line)}</p>`).join('')}
${button ? `<p style="margin-top:24px"><a href="${escape(button[1])}" style="display:inline-block;padding:13px 20px;border-radius:9px;background:#214f3a;color:#fff;font-weight:bold;text-decoration:none">${escape(button[0])}</a></p>` : ''}</div></body>`;

const TEXTS = {
  fr: {
    hello: (n) => `Bonjour ${n},`, button: 'Voir mes réservations', people: (n) => `Nombre de personnes : ${n}`, when: (d) => `Date : ${d} (heure du Cameroun)`,
    total: (n) => `Prix total : ${n} FCFA`, topay: 'Paiement : à régler. Nous vous indiquerons comment payer.',
    booking_confirmed: ['Votre visite est réservée', 'Votre guide vous attendra sur place. Vous pouvez annuler jusqu’à 5 heures avant le début.'],
    booking_cancelled: ['Votre réservation est annulée', 'Vous pouvez réserver une autre visite quand vous voulez.'],
    visit_cancelled: ['Votre visite a dû être annulée', 'Nous sommes désolés : cette visite n’aura pas lieu. Vous pouvez choisir une autre date.'],
    place_free: ['Une place s’est libérée', 'Acceptez vite : la place vous est gardée jusqu’à'], accept: 'Accepter la place', refund: 'Votre paiement va être remboursé.'
  },
  en: {
    hello: (n) => `Hello ${n},`, button: 'See my bookings', people: (n) => `Number of people: ${n}`, when: (d) => `Date: ${d} (Cameroon time)`,
    total: (n) => `Total price: ${n} FCFA`, topay: 'Payment: still to be made. We will tell you how to pay.',
    booking_confirmed: ['Your visit is booked', 'Your guide will meet you there. You can cancel up to 5 hours before the start.'],
    booking_cancelled: ['Your booking is cancelled', 'You can book another visit whenever you like.'],
    visit_cancelled: ['Your visit had to be cancelled', 'We are sorry: this visit will not take place. You can choose another date.'],
    place_free: ['A place is free', 'Accept soon: the place is kept for you until'], accept: 'Accept the place', refund: 'Your payment will be refunded.'
  }
};

function compose({ kind, data, name, lang }, site) {
  const words = TEXTS[lang] || TEXTS.fr;
  const date = (value) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Douala' }).format(new Date(value));
  const place = data[`place_${lang}`] || data.place_fr || data.place_en || data.slug;
  const [title, note] = words[kind];
  const subject = `${title} – ${place}`;
  return [subject, page(title, [
    words.hello(name), place, words.when(date(data.starts_at)), data.people && words.people(data.people),
    kind === 'booking_confirmed' && words.total(Number(data.total).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR')),
    kind === 'booking_confirmed' && words.topay,
    kind === 'place_free' ? `${note} ${date(data.expires_at)}.` : note,
    data.refund && words.refund
  ], [kind === 'place_free' ? words.accept : words.button, `${site}/my-bookings.html`])];
}

// Emails about the account itself. Only the local stand-in uses these: a real Supabase project sends its own.
function sendAccountLink(kind, user, link) {
  const english = user.raw_user_meta_data?.lang === 'en';
  const [title, line, button] = kind === 'signup' ? (english
    ? ['Confirm your email address', 'Welcome to Xplorea! Click the button to confirm your email address and open your account. The link works for 1 hour. If you did not create an account, ignore this email.', 'Confirm my account']
    : ['Confirmez votre adresse e-mail', 'Bienvenue sur Xplorea ! Cliquez sur le bouton pour confirmer votre adresse e-mail et ouvrir votre compte. Le lien marche pendant 1 heure. Si vous n’avez pas créé de compte, ignorez cet e-mail.', 'Confirmer mon compte']) : english
    ? ['Choose a new password', 'Click the button to choose a new password. If you did not ask for this, ignore this email.', 'Choose a new password']
    : ['Choisissez un nouveau mot de passe', 'Cliquez sur le bouton pour choisir un nouveau mot de passe. Si vous n’avez rien demandé, ignorez cet e-mail.', 'Choisir un mot de passe'];
  return send(user.email, title, page(title, [line], [button, link]));
}

// Sends everything waiting in the email_outbox table.
async function flush(site) {
  if (!canSend()) return 0;
  const { asServer, unwrap } = require('./supabase');
  const waiting = unwrap(await asServer().rpc('take_emails')) || [];
  let sent = 0;
  for (const email of waiting) {
    try {
      await send(email.email, ...compose(email, config.siteUrl || site), `visitbertoua-${email.id}`);
      unwrap(await asServer().from('email_outbox').update({ sent_at: new Date().toISOString() }).eq('id', email.id));
      sent++;
    } catch (error) {
      console.error('Email not sent:', error.message);
    }
  }
  return sent;
}

module.exports = { flush, send, page, hasMailer, sendAccountLink, canSend, escape, keepWith: (save) => { keepLocally = save; } };
