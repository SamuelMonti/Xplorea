// fabriquer-application-android.bat : fabrique frontend/downloads/xplorea.apk.
// Outils libres (Java Temurin, aapt2, R8, apksig, Robolectric), rangés dans mobile/.tools au premier lancement.
// La clé de signature est dans mobile/keys. SAUVEGARDEZ CE DOSSIER : sans lui, l'application ne peut plus être mise à jour.
const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const HERE = __dirname;
const TOOLS = path.join(HERE, '.tools');
const KEYS = path.join(HERE, 'keys');
const OUT = path.join(TOOLS, 'build');
const settings = JSON.parse(fs.readFileSync(path.join(HERE, 'app.json'), 'utf8'));
const APK = path.join(HERE, '../frontend/downloads/xplorea.apk');
const GOOGLE = 'https://dl.google.com/android/maven2/com/android/tools';
const FILES = {
  'jdk.zip': 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse',
  'aapt2.jar': `${GOOGLE}/build/aapt2/8.7.3-12006047/aapt2-8.7.3-12006047-windows.jar`,
  'r8.jar': `${GOOGLE}/r8/8.7.18/r8-8.7.18.jar`,
  'apksig.jar': `${GOOGLE}/build/apksig/8.7.3/apksig-8.7.3.jar`,
  'android.jar': 'https://repo1.maven.org/maven2/org/robolectric/android-all/15-robolectric-12650502/android-all-15-robolectric-12650502.jar'
};

function run(program, args, options = {}) {
  const done = spawnSync(program, args, { encoding: 'utf8', maxBuffer: 1e8, ...options });
  if (done.status !== 0) throw new Error(`${path.basename(program)} : ${(done.stderr || done.stdout || String(done.error)).slice(0, 3000)}`);
  return done.stdout;
}
async function download(name) {
  const file = path.join(TOOLS, name);
  if (fs.existsSync(file)) return;
  console.log(`  Téléchargement de ${name}...`);
  // curl (part of Windows) goes on where it stopped when the connection is cut.
  const code = await new Promise((done) => spawn('C:/Windows/System32/curl.exe',
    ['-fsSL', '-C', '-', '--retry', '20', '--retry-all-errors', '--retry-delay', '2', '-o', `${file}.part`, FILES[name]], { stdio: 'inherit' }).on('close', done));
  if (code !== 0) throw new Error(`${name} : le téléchargement a échoué. Vérifiez votre connexion, puis relancez : il reprendra où il s’est arrêté.`);
  fs.renameSync(`${file}.part`, file);
}
const unzip = (file, folder) => {
  fs.mkdirSync(folder, { recursive: true });
  run('C:/Windows/System32/tar.exe', ['-xf', file, '-C', folder]);
};
const list = (folder, end) => fs.readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(end)).map((name) => path.join(folder, name));

// Adds classes.dex to the package made by aapt2.
function addDex(apk, dex) {
  const zip = fs.readFileSync(apk);
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const count = zip.readUInt16LE(end + 10);
  const size = zip.readUInt32LE(end + 12);
  const start = zip.readUInt32LE(end + 16);
  const data = fs.readFileSync(dex);
  const packed = zlib.deflateRawSync(data, { level: 9 });
  const name = Buffer.from('classes.dex');
  const common = Buffer.alloc(26);
  common.writeUInt16LE(20, 0);
  common.writeUInt16LE(8, 4);
  common.writeUInt16LE(0x21, 8);
  common.writeUInt32LE(zlib.crc32(data), 10);
  common.writeUInt32LE(packed.length, 14);
  common.writeUInt32LE(data.length, 18);
  common.writeUInt16LE(name.length, 22);
  const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), common, name, packed]);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(start, 10);
  const central = Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), common, tail, name]);
  const last = Buffer.from(zip.subarray(end));
  last.writeUInt16LE(count + 1, 8);
  last.writeUInt16LE(count + 1, 10);
  last.writeUInt32LE(size + central.length, 12);
  last.writeUInt32LE(start + local.length, 16);
  fs.writeFileSync(apk, Buffer.concat([zip.subarray(0, start), local, zip.subarray(start, start + size), central, last]));
}

(async () => {
  const site = new URL(settings.site);
  if (site.protocol !== 'https:') throw new Error('Dans mobile/app.json, "site" doit commencer par https://');
  fs.mkdirSync(TOOLS, { recursive: true });
  await Promise.all(Object.keys(FILES).map(download));
  if (!fs.existsSync(path.join(TOOLS, 'jdk'))) unzip(path.join(TOOLS, 'jdk.zip'), path.join(TOOLS, 'jdk'));
  if (!fs.existsSync(path.join(TOOLS, 'aapt2'))) unzip(path.join(TOOLS, 'aapt2.jar'), path.join(TOOLS, 'aapt2'));
  const bin = path.join(TOOLS, 'jdk', fs.readdirSync(path.join(TOOLS, 'jdk'))[0], 'bin');
  const java = path.join(bin, 'java.exe');
  const tool = (name) => path.join(TOOLS, name);

  // The signing key: made once, never published.
  const store = path.join(KEYS, 'xplorea.p12');
  const secret = path.join(KEYS, 'password.txt');
  if (!fs.existsSync(store)) {
    fs.mkdirSync(KEYS, { recursive: true });
    fs.writeFileSync(secret, crypto.randomBytes(24).toString('hex'), { flag: 'wx' });
    run(path.join(bin, 'keytool.exe'), ['-genkeypair', '-keystore', store, '-storetype', 'PKCS12', '-storepass:file', secret, '-alias', 'xplorea',
      '-keyalg', 'RSA', '-keysize', '3072', '-validity', '18250', '-dname', 'CN=Xplorea']);
    console.log('  Clé de signature créée dans mobile/keys. Gardez une copie de ce dossier.');
  }

  fs.rmSync(OUT, { recursive: true, force: true });
  for (const name of ['gen', 'classes', 'dex', 'java']) fs.mkdirSync(path.join(OUT, name), { recursive: true });
  const source = path.join(HERE, 'android');
  const aapt2 = path.join(TOOLS, 'aapt2/aapt2.exe');
  const manifest = path.join(OUT, 'AndroidManifest.xml');
  fs.writeFileSync(manifest, fs.readFileSync(path.join(source, 'AndroidManifest.xml'), 'utf8').replaceAll('SITE_HOST', site.host));
  fs.writeFileSync(path.join(OUT, 'java/Site.java'), `package com.xplorea.app;\nfinal class Site { static final String HOST = ${JSON.stringify(site.host)}; static final String VERSION = ${JSON.stringify(settings.version)}; }\n`);

  console.log('  Fabrication...');
  run(aapt2, ['compile', '--dir', path.join(source, 'res'), '-o', path.join(OUT, 'res.zip')]);
  const draft = path.join(OUT, 'draft.apk');
  run(aapt2, ['link', '-I', tool('android.jar'), '--manifest', manifest, '--java', path.join(OUT, 'gen'), '-o', draft, '--auto-add-overlay',
    '--min-sdk-version', '24', '--target-sdk-version', '35', '--version-code', String(settings.versionCode), '--version-name', settings.version, path.join(OUT, 'res.zip')]);
  run(path.join(bin, 'javac.exe'), ['-encoding', 'UTF-8', '-source', '11', '-target', '11', '-Xlint:-options', '-classpath', tool('android.jar'), '-d', path.join(OUT, 'classes'),
    ...list(path.join(source, 'java'), '.java'), ...list(path.join(OUT, 'java'), '.java'), ...list(path.join(OUT, 'gen'), '.java')]);
  run(java, ['-cp', tool('r8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '24', '--lib', tool('android.jar'), '--output', path.join(OUT, 'dex'), ...list(path.join(OUT, 'classes'), '.class')]);
  addDex(draft, path.join(OUT, 'dex/classes.dex'));

  fs.mkdirSync(path.dirname(APK), { recursive: true });
  const print = run(java, ['-cp', tool('apksig.jar'), path.join(HERE, 'Sign.java'), store, secret, draft, APK]).trim();
  const file = fs.readFileSync(APK);
  const folder = path.join(HERE, '../frontend/.well-known');
  fs.mkdirSync(folder, { recursive: true });
  // Tells Android that this website and this application belong together.
  fs.writeFileSync(path.join(folder, 'assetlinks.json'), `${JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: 'com.xplorea.app', sha256_cert_fingerprints: [print.match(/../g).join(':').toUpperCase()] } }], null, 2)}\n`);
  console.log(`\n  [OK] frontend/downloads/xplorea.apk  version ${settings.version}, ${Math.round(file.length / 1024)} Ko, pour ${site.host}\n`);
})().catch((error) => { console.error(`\n  [ERREUR] ${error.message}\n`); process.exit(1); });
