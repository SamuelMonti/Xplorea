// Vercel runs this before publishing: it writes the public settings into the pages.
const fs = require('node:fs');
const path = require('node:path');
if (process.env.VERCEL && !process.env.SECRET_KEY) {
  console.error('\n[A FAIRE] La variable SECRET_KEY manque dans Vercel : Settings > Environment Variables.\nSa valeur est le contenu du fichier backend/data/secret.key. Ensuite : Deployments > Redeploy.\n');
  process.exit(1);
}
const config = require('../src/config');

const lib = path.join(__dirname, '../../frontend/js/lib');
fs.mkdirSync(path.join(lib, 'vendor'), { recursive: true });
fs.copyFileSync(path.join(__dirname, '../node_modules/@supabase/supabase-js/dist/umd/supabase.js'), path.join(lib, 'vendor/supabase.js'));
if (!config.isLocal) fs.writeFileSync(path.join(lib, 'env.js'), config.browserScript());

// The pages name the public address of the website (search engines, link previews).
const ADDRESS = 'https://xplorea.vercel.app';
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const address = config.siteUrl || (host ? `https://${host}` : ADDRESS);
if (process.env.VERCEL && address !== ADDRESS) {
  const pages = path.join(__dirname, '../../frontend');
  for (const name of fs.readdirSync(pages).filter((file) => /\.(html|xml|txt)$/.test(file))) {
    const file = path.join(pages, name);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll(ADDRESS, address));
  }
}
console.log('Build finished.');
