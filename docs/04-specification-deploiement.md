# VisitBertoua AI : Spécification de déploiement

**Phase 4 : Déploiement.** Comment publier le site pour tous, et comment le maintenir en ligne longtemps ?

Version 1.0, 26 décembre 2026. Offres et limites relevées à cette date ; à revérifier avant la mise en service.

## 1. Points à connaître avant de commencer

| Service | Contrainte | Conséquence |
|---------|-----------|-------------|
| Vercel Hobby (gratuit) | Réservé à un usage personnel non commercial | Dès que le site encaisse de l'argent, passer au plan **Pro** |
| Supabase Free | Projet mis en pause après une semaine d'activité insuffisante ; 500 Mo de base | Passer à **Pro** pour la production |
| Resend Free | 100 e-mails par jour, 3 000 par mois | Surveiller le quota |
| Resend | Un domaine vérifié est nécessaire pour écrire aux clients | **Acheter un nom de domaine** |
| OpenRouter gratuit | 50 requêtes par jour (1 000 après 10 $ de crédits) | Prévoir 10 $ |
| Google Maps Embed | Usage gratuit, clé obligatoire ; compte de facturation Google Cloud en général requis | Carte bancaire à prévoir |
| Mobile Money | Compte marchand avec vérification d'identité | Commencer les démarches tôt |

## 2. Environnements

| Environnement | Usage | Données et paiement |
|---------------|-------|---------------------|
| Local | Développement dans VS Code | Projet Supabase de test, paiement test |
| Préproduction | Vérification (URL de prévisualisation Vercel) | Projet de test, paiement test |
| Production | Public | Projet de production, paiement réel |

## 3. Variables d'environnement

| Variable | Secrète | Rôle |
|----------|---------|------|
| `SUPABASE_URL` | non | Adresse du projet |
| `SUPABASE_PUBLISHABLE_KEY` | non | Clé publique (ou `anon`) |
| `SUPABASE_SECRET_KEY` | **oui** | Clé serveur (ou `service_role`) |
| `RESEND_API_KEY` | **oui** | Envoi des e-mails |
| `EMAIL_FROM` | non | Expéditeur sur votre domaine |
| `PAYMENT_PUBLIC_KEY` | non | Clé du prestataire |
| `PAYMENT_PRIVATE_KEY` | **oui** | Transferts et remboursements |
| `PAYMENT_WEBHOOK_SECRET` | **oui** | Vérification des notifications |
| `OPENROUTER_API_KEY` | **oui** | Agent IA |
| `LLM_MODELS` | non | Liste des modèles, avec secours |
| `GOOGLE_MAPS_KEY` | non, mais restreinte | Cartes |
| `CRON_SECRET` | **oui** | Protège la tâche planifiée |
| `SITE_URL` | non | Liens dans les e-mails |

Le fichier `.env` n'est jamais envoyé sur GitHub.

## 4. Étapes de publication

### 4.1 Code

1. Créer un dépôt GitHub privé et y pousser le projet.
2. Vérifier que `.env` figure dans `.gitignore`.

### 4.2 Supabase

1. Créer le projet de production dans la région disponible la plus proche (Europe).
2. Appliquer les migrations :

```bash
npx supabase login
npx supabase link --project-ref <reference>
npx supabase db push
```

3. Vérifier que la RLS est active.
4. Configurer les adresses de redirection d'authentification.
5. Configurer Resend comme serveur SMTP pour les e-mails de compte.
6. Activer `pg_cron` et `pg_net`, puis planifier les expirations et les e-mails chaque minute.
7. Créer le premier administrateur.

### 4.3 Vercel

1. Importer le dépôt.
2. Commande de construction : `npm run build`. Dossier de sortie : `public`.
3. Saisir les variables, séparément pour la prévisualisation et la production.
4. Déployer.

### 4.4 Domaine et e-mails

1. Acheter un domaine (par exemple `visitbertoua.com`, si disponible).
2. L'ajouter dans Vercel et régler le DNS. HTTPS est automatique.
3. Ajouter le domaine dans Resend avec les enregistrements SPF et DKIM. Ajouter aussi DMARC.

### 4.5 Services externes

- Google Cloud : restreindre la clé au domaine et à l'API Embed ; créer une alerte de budget.
- Paiement : déclarer l'URL `https://<domaine>/api/payments/webhook`, puis passer aux clés réelles après les tests.
- Vérifier auprès du prestataire que les **transferts sortants** (remboursements) sont activés.

## 5. Liste de contrôle avant ouverture

- [ ] Scénarios R-01 à R-10 réussis.
- [ ] Paiement et remboursement réels testés avec un petit montant, sur MTN et Orange.
- [ ] E-mails reçus, hors courrier indésirable.
- [ ] Aucune clé secrète dans le code envoyé au navigateur.
- [ ] Mentions légales, conditions d'annulation et politique de confidentialité publiées.
- [ ] Contenus vérifiés, photos autorisées.
- [ ] Test sur téléphone avec réseau lent.

## 6. Mise à jour et retour arrière

1. Travailler sur une branche et ouvrir une demande de fusion.
2. Tester l'URL de prévisualisation.
3. Fusionner dans `main` : la production se met à jour.
4. En cas de problème, restaurer le déploiement précédent depuis Vercel.

Les changements de base se font par nouvelles migrations, après une sauvegarde.

## 7. Rester en ligne longtemps

### Fréquence d'entretien

| Fréquence | Actions |
|-----------|---------|
| Chaque jour | Vérifier paiements, remboursements échoués, e-mails non envoyés |
| Chaque semaine | Lire les journaux, modérer les commentaires, contrôler les quotas |
| Chaque mois | Sauvegarde hors Supabase (`npx supabase db dump`), mise à jour des dépendances, factures |
| Chaque trimestre | Test de restauration, vérification des modèles IA gratuits, mise à jour des fiches |
| Chaque année | Renouveler le domaine, revoir tarifs et conditions des services |

### Surveillance

- Service de surveillance de disponibilité avec alerte par e-mail.
- Alertes de dépense sur Vercel et Google Cloud.
- Renouvellement automatique du domaine.
- Au moins deux personnes ayant accès aux comptes, avec double authentification.

Une visite régulière d'un outil de surveillance ne remplace pas un plan payant : ne comptez pas dessus pour éviter la pause de Supabase en production.

## 8. Budget indicatif

| Poste | Coût approximatif |
|-------|-------------------|
| Vercel Pro | environ 20 $ par mois et par membre |
| Supabase Pro | environ 25 $ par mois |
| Domaine | environ 10 à 20 $ par an |
| Crédits OpenRouter | 10 $ au départ |
| Resend | 0 $ sous le quota |
| Mobile Money | commission par transaction, selon le prestataire |

Soit environ **45 $ par mois** en exploitation réelle, hors commissions. Pendant le développement et la démonstration sans encaissement réel, les offres gratuites suffisent.

## 9. En cas d'incident

| Incident | Première action |
|----------|-----------------|
| Site indisponible | Consulter les pages d'état de Vercel et Supabase, restaurer le dernier déploiement |
| Base en pause | Restaurer le projet depuis le tableau de bord Supabase |
| Paiements bloqués | Désactiver le bouton de paiement, informer les clients, comparer avec le relevé du prestataire |
| Clé divulguée | La révoquer, en créer une nouvelle, redéployer |
| Agent IA en panne | Changer `LLM_MODELS` ; la FAQ reste disponible |

## Sources

- [Vercel, règles d'usage équitable](https://vercel.com/docs/limits/fair-use-guidelines)
- [Supabase, tarifs](https://supabase.com/pricing)
- [Resend, limites d'envoi](https://resend.com/docs/knowledge-base/resend-sending-limits)
- [OpenRouter, limites des modèles gratuits](https://openrouter.zendesk.com/hc/en-us/articles/39501163636379)
- [Google Maps Embed, facturation](https://developers.google.com/maps/documentation/embed/usage-and-billing)
- [Notch Pay, Mobile Money](https://developer.notchpay.co/accept-payments/mobile-money)
