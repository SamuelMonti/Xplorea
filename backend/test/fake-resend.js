// Loaded before the server in confirm.test.js: answers like Resend's test mode, without sending anything.
const real = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (String(url) !== 'https://api.resend.com/emails') return real(url, options);
  const mail = JSON.parse(options.body);
  if (mail.to[0].endsWith('@broken.cm')) return new Response('{"message":"Internal error"}', { status: 500 });
  if (!mail.to[0].endsWith('@owner.cm')) {
    return new Response(JSON.stringify({ name: 'validation_error', message: 'You can only send testing emails to your own email address (x@owner.cm).' }), { status: 403 });
  }
  console.log(`MAIL ${JSON.stringify(mail)}`);
  return new Response('{"id":"1"}');
};
