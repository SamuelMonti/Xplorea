// tester-emails.bat : envoie un vrai e-mail avec Gmail ou Resend et dit ce qui ne va pas. N'affiche jamais les mots de passe.
const fs = require('node:fs');
const path = require('node:path');
const { createInterface } = require('node:readline/promises');

const envFile = path.join(__dirname, '../.env');
if (!process.env.SKIP_ENV_FILE && fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { send, page } = require('../src/mail');
const { mailer } = require('../src/config');
const value = (name) => (process.env[name] || '').trim();

(async () => {
  if (Boolean(value('GMAIL_USER')) !== Boolean(value('GMAIL_APP_PASSWORD'))) {
    console.log(`\n  [A FAIRE] Gmail : il manque ${value('GMAIL_USER') ? 'GMAIL_APP_PASSWORD' : 'GMAIL_USER'}.\n  -> Remplissez les deux lignes dans backend/.env, puis enregistrez (Ctrl + S).\n`);
    return;
  }
  if (!mailer) {
    console.log('\n  [A FAIRE] Aucun service d’e-mails.\n  -> Ouvrez backend/.env, remplissez les deux lignes GMAIL (ou RESEND_API_KEY), puis enregistrez (Ctrl + S).\n');
    return;
  }
  console.log(`\n  Service utilisé : ${mailer === 'gmail' ? 'Gmail' : 'Resend'}`);
  let to = process.argv[2];
  if (!to) {
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    to = (await ask.question('\n  Envoyer un e-mail de test à quelle adresse ? ')).trim();
    ask.close();
  }
  try {
    await send(to, 'Xplorea : test réussi', page('Test réussi', ['Votre site peut envoyer des e-mails.']));
    console.log('\n  [OK] E-mail envoyé. Regardez la boîte de réception et les spams.\n');
  } catch (error) {
    const text = error.message;
    const help = error.code === 'EAUTH' ? 'Gmail refuse la connexion.\n  -> Il faut un « mot de passe d’application » de 16 lettres (myaccount.google.com/apppasswords), pas votre mot de passe Gmail habituel.\n  -> Vérifiez aussi GMAIL_USER.'
      : mailer === 'gmail' && /limit/i.test(text) ? 'Gmail a atteint sa limite d’envoi du jour.\n  -> Réessayez demain.'
      : mailer === 'gmail' ? `L’e-mail n’est pas parti (${text}).\n  -> Vérifiez votre connexion Internet et l’adresse.`
      : error.reason === 'email_test_mode' ? 'Mode test : Resend n’écrit qu’à l’adresse de votre compte Resend.\n  -> Essayez avec cette adresse, ou vérifiez un nom de domaine (resend.com/domains) et remplissez EMAIL_FROM.'
      : /answered 401|API key/i.test(text) ? 'La clé est refusée.\n  -> Recopiez-la en entier depuis resend.com/api-keys dans backend/.env.'
        : /not verified/i.test(text) ? 'Le domaine de EMAIL_FROM n’est pas encore vérifié.\n  -> resend.com/domains, ou videz EMAIL_FROM pour le mode test.'
          : /fetch failed|timeout|aborted/i.test(text) ? 'Resend ne répond pas.\n  -> Vérifiez votre connexion Internet.' : text;
    console.log(`\n  [ERREUR] ${help}\n`);
    process.exitCode = 1;
  }
})();
