const path = require('node:path');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const config = require('./config');

const FRONTEND = path.join(__dirname, '../../frontend');
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin', // OpenStreetMap needs the site address
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()'
};

module.exports = function createApp({ local } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY || process.env.VERCEL) app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.set({ ...HEADERS, ...(config.production ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}) });
    next();
  });

  // Changes are only accepted from our own pages (CSRF protection).
  const sameOrigin = (req, res, next) => {
    const { origin } = req.headers;
    if (!['GET', 'HEAD'].includes(req.method) && (!origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.host)) {
      return res.status(403).json({ error: 'Request from another website refused.' });
    }
    next();
  };
  app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, message: { error: 'Too many requests.' } }), sameOrigin, (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, express.json({ limit: '20kb' }));
  app.use('/api/chat', require('./routes/chat'));
  app.use('/api', require('./routes/api'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  if (local) local(app);

  // On Vercel the pages are served directly, with the headers of vercel.json.
  const go = (to) => (req, res) => res.redirect(to);
  app.get('/', go('/visit.html'));
  app.get('/visitbertoua.html', (req, res) => res.redirect(req.query.tab === 'register' ? `/signup.html${req.query.role === 'partner' ? '?role=partner' : ''}` : '/login.html'));
  app.get('/register.html', go('/signup.html'));
  app.get(/^\/admin\/?$/, go('/admin.html'));
  app.get('/js/lib/env.js', (req, res) => {
    const script = config.isLocal ? config.browserScript().replace('"url":""', '"url":location.origin+"/supabase"') : config.browserScript();
    res.set('Cache-Control', 'no-store').type('js').send(script);
  });
  app.use(express.static(FRONTEND, {
    index: false,
    setHeaders(res, file) {
      if (file.endsWith('.html')) res.set({ 'Content-Security-Policy': config.policy, 'Cache-Control': 'no-cache' });
      else if (/\.(js|css)$/.test(file)) res.set('Cache-Control', 'no-cache');
    }
  }));
  app.use((req, res) => {
    if (!req.accepts('html') || /\.\w+$/.test(req.path) && !req.path.endsWith('.html')) return res.status(404).type('text').send('Page not found');
    res.status(404).set('Content-Security-Policy', config.policy).sendFile(path.join(FRONTEND, '404.html'));
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error);
    const message = status === 500 ? 'Something went wrong on the server.'
      : error.type === 'entity.parse.failed' ? 'The request is not valid JSON.' : error.message;
    res.status(status).json({ error: message });
  });
  return app;
};
