// Encrypts ID card numbers, so a copy of the database alone does not reveal them.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { fail } = require('./validate');

function loadKey() {
  if (process.env.SECRET_KEY) {
    if (!/^[0-9a-f]{64}$/i.test(process.env.SECRET_KEY)) throw new Error('SECRET_KEY must be 64 characters, using only 0-9 and a-f.');
    return Buffer.from(process.env.SECRET_KEY, 'hex');
  }
  if (process.env.NODE_ENV === 'production') throw new Error('SECRET_KEY is missing.');
  if (process.env.DATA_DIR === ':memory:') return crypto.randomBytes(32);
  const folder = process.env.DATA_DIR || path.join(__dirname, '../data');
  const file = path.join(folder, 'secret.key');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
  }
  const key = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
  if (key.length !== 32) throw new Error(`${file} is damaged. Restore it from your backup.`);
  return key;
}

const master = loadKey();
const derive = (purpose) => Buffer.from(crypto.hkdfSync('sha256', master, '', purpose, 32));
const encryptionKey = derive('id-card-encryption');
const lookupKey = derive('id-card-lookup');

function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

function decrypt(stored) {
  const raw = Buffer.from(stored, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
}

// The same number always gives the same fingerprint, so numbers can be compared without decrypting.
const fingerprint = (value) => crypto.createHmac('sha256', lookupKey).update(value).digest('hex');
const sameText = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function readIdCard(value) {
  const number = typeof value === 'string' ? value.replace(/[\s.-]/g, '').toUpperCase() : '';
  if (!/^[A-Z0-9]{6,20}$/.test(number) || !/\d{4}/.test(number)) fail('ID card number is not valid.');
  return number;
}

module.exports = { derive, encrypt, decrypt, fingerprint, sameText, readIdCard };
