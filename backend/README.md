# Xplorea

## Utiliser le site sur cet ordinateur

Double-cliquez sur `start-xplorea.bat`, puis ouvrez http://localhost:3000.
Sans clé Supabase, les données restent dans `backend/data/`. Sans clé Resend, les e-mails ne partent pas : ils s'affichent sur http://localhost:3000/local/mail, et les nouveaux comptes sont ouverts tout de suite.

Avec Gmail (`GMAIL_USER` et `GMAIL_APP_PASSWORD`, sans nom de domaine) ou une clé Resend (`RESEND_API_KEY`) dans `backend/.env`, chaque nouveau compte est confirmé par un lien reçu par e-mail. Double-cliquez sur `tester-emails.bat` pour vérifier l'envoi. Gmail est utilisé en premier s'il est rempli. Tant que le site est sur `localhost`, le lien s'ouvre seulement sur cet ordinateur.

Mot de passe administrateur perdu : laissez le site ouvert et lancez `npm run reset-admin` dans le dossier `backend`.

## Passer à Supabase

Les données créées en local (nouveaux comptes, réservations) ne sont pas copiées vers Supabase.

1. Créez un projet sur https://supabase.com.
2. **SQL Editor** : si le projet contient déjà des tables d'une ancienne version, exécutez d'abord `supabase/0-ranger-ancien.sql`. Puis exécutez `supabase/schema.sql`, puis `supabase/seed.sql`.
3. Remplissez `backend/.env` : les trois lignes Supabase et `ADMIN_EMAIL` (votre vraie adresse).
4. **Authentication > URL Configuration** : *Site URL* = l'adresse du site ; *Redirect URLs* = `http://localhost:3000/**` et `https://votre-site/**`.
5. **Authentication > Email > SMTP Settings** : hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = clé Resend. Sans domaine vérifié dans Resend, seule votre propre adresse reçoit les e-mails. Sans domaine, utilisez plutôt Gmail : hôte `smtp.gmail.com`, port `465`, utilisateur = votre adresse Gmail, mot de passe = mot de passe d'application.
6. **Authentication > Email Templates** : collez `supabase/emails/1-confirmation.html` (Confirm sign up) et `supabase/emails/2-mot-de-passe.html` (Reset password). Puis **Authentication > Sign In / Providers > Email** : activez **Confirm email** : chaque compte est confirmé par le lien reçu par e-mail.
   Plus simple pour les étapes 4 à 6 : remplissez les deux lignes GMAIL dans `backend/.env`, puis double-cliquez sur `regler-supabase.bat`.
7. Double-cliquez sur `verifier-supabase.bat` : il dit ce qui manque.
8. Redémarrez le site sur cet ordinateur **avant** la mise en ligne : l'administrateur est créé et les comptes de la première version (`backend/data/visitbertoua.db`) sont importés. Ces personnes utilisent « Mot de passe oublié ».

Un e-mail part à la création d'un compte et pour un mot de passe oublié.

## Mettre en ligne (Vercel)

1. Importez le dossier du projet dans Vercel : `vercel.json` contient déjà les réglages.
2. Dans **Environment Variables**, ajoutez : `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SITE_URL`, `SECRET_KEY`, `CRON_SECRET`, et `ANTHROPIC_API_KEY` si vous voulez l'IA.
   - `SECRET_KEY` doit être **le contenu de `backend/data/secret.key`**, sinon les cartes d'identité déjà enregistrées seront illisibles.
   - `CRON_SECRET` : un long mot de passe au hasard.
3. Faites appeler `https://votre-site/api/jobs` toutes les 5 minutes, avec l'en-tête `Authorization: Bearer <CRON_SECRET>` (service de minuteur au choix). Il libère les places non acceptées et prévient la liste d'attente.

N'envoyez jamais `backend/.env` ni `backend/data/` sur Internet.

## Paiement

Mobile Money n'est pas encore relié. Les réservations sont « à payer » ; l'administrateur note le paiement ou le remboursement à la main (Administration > Réservations).

## Sécurité

- Les droits sont dans la base (RLS, `supabase/schema.sql`) : cacher une page n'est pas la protection.
- Le navigateur ne reçoit que la clé publique.
- La limite de 7 personnes et les prix sont calculés par la base.
- Vérifier : `npm test` dans `backend`.

## Où changer quoi

| Quoi | Où |
|---|---|
| Lieux, textes, photos, FAQ, dates, prix, guides | Page Administration |
| Liens Facebook, WhatsApp, Instagram | `frontend/js/social.js` |
| Traductions des boutons et messages | `frontend/js/lang-fr.js` |
