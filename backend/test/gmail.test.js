// Gmail is used first, with a safe recipient. Nothing is really sent.
const { test } = require('node:test');
const assert = require('node:assert/strict');

test('Gmail sends to exactly one person, whatever was typed as the address', async () => {
  Object.assign(process.env, { SUPABASE_URL: '', GMAIL_USER: 'site@gmail.test', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop', RESEND_API_KEY: 'test' });
  const nodemailer = require('nodemailer');
  const real = nodemailer.createTransport;
  const sent = [];
  let options;
  nodemailer.createTransport = (given) => {
    options = given;
    const transport = real({ jsonTransport: true });
    return { sendMail: async (mail) => { const info = await transport.sendMail(mail); sent.push({ to: info.envelope.to, from: info.envelope.from }); } };
  };
  const config = require('../src/config');
  const mail = require('../src/mail');
  assert.equal(config.mailer, 'gmail');
  assert.ok(!config.browserScript().includes('gmail.test'), 'the address never reaches the browser');
  await mail.sendAccountLink('signup', { email: 'marie@test.cm', raw_user_meta_data: {} }, 'http://localhost/verify');
  assert.deepEqual(sent[0], { to: ['marie@test.cm'], from: 'site@gmail.test' });
  assert.equal(options.auth.pass, 'abcdefghijklmnop');
  assert.ok(options.requireTLS && options.tls?.rejectUnauthorized !== false, 'the password only travels on a checked, encrypted line');
  await mail.send('a@test.cm,b@test.cm', 'x', 'x').catch(() => {});
  assert.ok(sent.every((one) => one.to.length <= 1), 'never two recipients');
});
