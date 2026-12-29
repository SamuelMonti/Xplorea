// npm run reset-admin          gives the administrator a new password (or creates the account)
// npm run import-accounts      copies the accounts of the first version into Supabase
const fs = require('node:fs');
const path = require('node:path');

const envFile = path.join(__dirname, '../.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const config = require('../src/config');
const { resetAdmin, importOldAccounts } = require('../src/accounts');

(async () => {
  if (config.isLocal) {
    config.url = `http://localhost:${process.env.PORT || 3000}/supabase`;
    const running = await fetch(`${config.url}/health`).then((response) => response.ok).catch(() => false);
    if (!running) return console.log('Start the website first (start-xplorea.bat), then run this again.');
  }
  if (process.argv[2] === 'import') {
    for (const { name, businesses } of await importOldAccounts(path.join(__dirname, '../data/visitbertoua.db'))) console.log(`Account brought over: ${name} (businesses: ${businesses})`);
    return;
  }
  const { email, password } = await resetAdmin();
  console.log(`Email:        ${email}\nNew password: ${password}`);
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
