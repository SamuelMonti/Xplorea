class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (message, status = 400) => { throw new HttpError(status, message); };

function text(value, label, max, required = false) {
  if (value !== undefined && value !== null && typeof value !== 'string') fail(`${label} is not valid.`);
  const clean = (value || '').trim();
  if (required && !clean) fail(`${label} is required.`);
  if (clean.length > max) fail(`${label} is too long (${max} characters at most).`);
  return clean || null;
}

module.exports = { HttpError, fail, text };
