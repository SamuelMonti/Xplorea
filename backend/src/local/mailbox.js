// Shows the emails that would have been sent. Only exists with the local stand-in.
const { escape } = require('../mail');

module.exports = (db) => async (req, res) => {
  const { rows } = await db.query('select * from auth.mails order by id desc limit 30');
  res.set({ 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'" }).type('html').send(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Boîte mail de test</title>
<body style="max-width:680px;margin:24px auto;padding:0 16px;font-family:Arial,sans-serif;color:#1d2922;background:#f8f6ef"><h1>Boîte mail de test</h1>
<p>Sans clé Resend, les e-mails du site arrivent ici, sur votre ordinateur. Personne d’autre ne les reçoit.</p><p><a href="/local/mail">Actualiser</a> · <a href="/visit.html">Retour au site</a></p>
${rows.map((mail) => `<article style="margin:24px 0;border:1px solid #ddd;border-radius:12px;overflow:hidden;background:#fff"><p style="padding:12px 16px;margin:0;border-bottom:1px solid #ddd"><b>${escape(mail.subject)}</b><br><small>${escape(mail.recipient)} · ${escape(new Date(mail.created_at).toLocaleString('fr-FR'))}</small></p>
<div>${mail.html.replace(/^<!doctype html><body[^>]*>|<\/body>$/g, '')}</div></article>`).join('') || '<p>Aucun e-mail pour le moment.</p>'}</body></html>`);
};
