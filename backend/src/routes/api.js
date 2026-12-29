// What a browser must not do alone: ID card numbers, counters, emails and timed jobs.
// Everything else goes from the browser to Supabase, where the security rules apply.
const crypto = require('node:crypto');
const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { asServer, unwrap, requireUser } = require('../supabase');
const { encrypt, decrypt, fingerprint, sameText, readIdCard } = require('../secrets');
const { fail } = require('../validate');
const mail = require('../mail');

const message = { error: 'Too many attempts. Please try again in 15 minutes.' };
const attempts = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true, message });
const counters = rateLimit({ windowMs: 60 * 1000, limit: 30, message: { error: 'Too many requests.' } });
const siteOf = (req) => `${req.protocol}://${req.get('host')}`;

// Has this partner given and confirmed an ID card number?
router.get('/identity', async (req, res) => {
  const user = await requireUser(req);
  if (user.role !== 'partner') return res.json({ needed: false });
  const saved = unwrap(await asServer().from('partner_ids').select('user_id').eq('user_id', user.id));
  const done = unwrap(await asServer().from('partner_sessions').select('user_id').eq('session_id', user.sessionId).eq('user_id', user.id));
  res.json({ needed: !done.length, firstTime: !saved.length });
});

const ANSWERS = {
  not_partner: ['You do not have access to this.', 403],
  used: ['This ID card number cannot be used. Please contact us.', 409],
  locked: [message.error, 429],
  wrong: ['Wrong ID card number.', 400]
};
router.post('/identity', attempts, async (req, res) => {
  const user = await requireUser(req);
  const number = readIdCard(req.body?.idCard);
  const result = unwrap(await asServer().rpc('check_identity', {
    p_user: user.id, p_session: user.sessionId, p_id_card: encrypt(number), p_fingerprint: fingerprint(number)
  }));
  if (result !== 'ok') fail(...ANSWERS[result]);
  res.json({ ok: true });
});

// The full number is only sent when the administrator asks for one partner's.
router.get('/admin/id-card/:id', async (req, res) => {
  const user = await requireUser(req);
  if (user.role !== 'admin') fail('You do not have access to this.', 403);
  if (!/^\d{1,15}$/.test(req.params.id)) fail('Not found.', 404);
  const [business] = unwrap(await asServer().from('businesses').select('user_id').eq('id', req.params.id));
  const [owner] = business ? unwrap(await asServer().from('partner_ids').select('id_card').eq('user_id', business.user_id)) : [];
  if (!owner) fail('No ID card number yet.', 404);
  res.json({ idCard: decrypt(owner.id_card) });
});

router.post('/partners/:id/:action', counters, async (req, res) => {
  if (!/^\d{1,15}$/.test(req.params.id) || !['view', 'contact'].includes(req.params.action)) fail('Not found.', 404);
  unwrap(await asServer().rpc('count_business', { p_id: req.params.id, p_action: req.params.action }));
  res.status(204).end();
});

// Called by the page just after a booking, so the confirmation leaves at once.
router.post('/emails', async (req, res) => {
  await requireUser(req);
  await mail.flush(siteOf(req));
  res.json({ active: mail.canSend() });
});

// Called by a timer (see README): ends old offers, gives places to the waiting list, sends emails.
router.get('/jobs', async (req, res) => {
  const wanted = `Bearer ${process.env.CRON_SECRET}`;
  if (!process.env.CRON_SECRET || !sameText(hash(req.get('authorization') || ''), hash(wanted))) fail('Not found.', 404);
  unwrap(await asServer().rpc('run_jobs'));
  res.json({ sent: await mail.flush(siteOf(req)) });
});
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

module.exports = router;
