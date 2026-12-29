// Vercel runs this before publishing: it writes the public settings into the pages.
const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/config');

const lib = path.join(__dirname, '../../frontend/js/lib');
fs.mkdirSync(path.join(lib, 'vendor'), { recursive: true });
fs.copyFileSync(path.join(__dirname, '../node_modules/@supabase/supabase-js/dist/umd/supabase.js'), path.join(lib, 'vendor/supabase.js'));
if (!config.isLocal) fs.writeFileSync(path.join(lib, 'env.js'), config.browserScript());
console.log('Build finished.');
