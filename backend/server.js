const fs = require('node:fs');
const path = require('node:path');

const envFile = path.join(__dirname, '.env');
if (!process.env.SKIP_ENV_FILE && fs.existsSync(envFile)) process.loadEnvFile(envFile);

const config = require('./src/config');
const createApp = require('./src/app');
const mail = require('./src/mail');

async function start() {
  const port = Number(process.env.PORT) || 3000;
  // On your own computer, only this computer can open the site.
  const host = process.env.HOST || (config.production ? '0.0.0.0' : 'localhost');
  let local;

  if (config.isLocal) {
    if (host !== 'localhost') throw new Error('Without a Supabase project the site only runs on this computer. Remove HOST, or add SUPABASE_URL.');
    const { derive } = require('./src/secrets');
    const folder = process.env.DATA_DIR === ':memory:' ? null : path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'pg');
    const { router, db } = await require('./src/local')({
      folder, jwtSecret: derive('local-tokens'), publicKey: config.publicKey, secretKey: config.secretKey, sendMail: mail.sendAccountLink, mustConfirm: mail.hasMailer()
    });
    if (!mail.hasMailer()) {
      mail.keepWith((to, subject, html) => db.query('insert into auth.mails (recipient, subject, html) values ($1, $2, $3)', [to, subject, html]));
    }
    local = (app) => {
      app.use('/supabase', router);
      app.get('/local/mail', require('./src/local/mailbox')(db));
    };
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => db.close().finally(() => process.exit(0)));
  }

  const server = createApp({ local }).listen(port, host, async (error) => {
    if (error) {
      console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Is the server already running?` : error);
      process.exit(1);
    }
    const site = `http://localhost:${server.address().port}`;
    if (config.isLocal) {
      config.url = `${site}/supabase`;
    }
    try {
      await require('./src/accounts').firstStart(config.siteUrl || site);
    } catch (problem) {
      if (config.isLocal) throw problem;
      console.error(`\n  Supabase n'est pas encore prêt : ${problem.message}\n  Lancez verifier-supabase.bat pour savoir quoi corriger.`);
    }
    const { asServer, unwrap } = require('./src/supabase');
    setInterval(() => asServer().rpc('run_jobs').then(unwrap).then(() => mail.flush(site)).catch((problem) => console.error('Jobs:', problem.message)), 60_000).unref();
    console.log(`\n  Xplorea is running: ${site}`);
    console.log(`  Data:   ${config.isLocal ? 'on this computer (fill the 3 SUPABASE lines in .env to use Supabase)' : config.url}`);
    console.log(`  Emails: ${!config.isLocal ? 'sent by Supabase (Authentication > Emails > SMTP Settings)' : mail.hasMailer() ? `sent by ${config.mailer === 'gmail' ? 'Gmail' : 'Resend'}. New accounts are confirmed with the link in the email` : `shown at ${site}/local/mail`}`);
    console.log(`  Chat:   ${require('./src/routes/chat').hasClaude() ? 'Claude AI' : 'basic answers (add ANTHROPIC_API_KEY to .env for the AI)'}\n`);
  });
}
start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
