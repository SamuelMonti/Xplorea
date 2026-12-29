# VisitBertoua AI : Cahier des charges

**Phase 1 : Conception.** Pourquoi crée-t-on cette application web, et pour qui ?

Version 1.0, 26 décembre 2026

## 1. Contexte

La ville de Bertoua, chef-lieu de la région de l'Est du Cameroun, possède des sites naturels, des lieux historiques, des hôtels et des restaurants qui méritent d'être mieux connus et valorise. C'est aussi une porte d'entrée vers les paysages forestiers de l'Est, sur l'axe Yaoundé, Bertoua, Garoua-Boulaï, Bangui. VisitBertoua AI est une application web qui vante et exalte la beauté touristique de la ville dans toute sa splendeur.

## 2. Problème à résoudre

Les points suivants sont des hypothèses à confirmer par une enquête sur le terrain (voir section 11).

- L'information touristique sur Bertoua est dispersée ou difficile à trouver.
- Un visiteur étranger ne sait pas quoi visiter, ni à qui poser ses questions.
- Il n'existe pas de moyen simple de réserver une visite guidée et de la payer.

### Retombées attendues (à vérifier)

- Une vitrine supplémentaire pour les hôtels, restaurants et artisans.
- Plus d'activité pour les guides, conducteurs de moto-taxi et transporteurs.
- Des occasions d'emploi pour les jeunes.

### Acteurs institutionnels à associer

| Acteur | Apport |
|--------|--------|
| Délégation régionale du tourisme | Coordination de l'information, identification des guides et opérateurs |
| Communauté urbaine de Bertoua | Contexte municipal et espaces publics |
| Gestionnaires des sites et autorités traditionnelles | Accès, histoires locales, pratiques à respecter |

Leur participation reste à confirmer.

## 3. Objectifs

| N° | Objectif | Indicateur proposé, à 6 mois |
|----|----------|------------------------------|
| O1 | Faire découvrir Bertoua en détail | Au moins 15 fiches complètes publiées |
| O2 | Permettre la réservation en temps réel | Réservation faite en moins de 3 minutes |
| O3 | Répondre aux questions à tout moment | Agent IA et FAQ disponibles |
| O4 | Toucher un public international | Site en français et en anglais |
| O5 | Recueillir les avis des visiteurs | Au moins 30 commentaires publiés |

## 4. Public cible

| Profil | Besoin principal |
|--------|------------------|
| Touriste international | Comprendre, se rassurer, réserver dans sa langue |
| Visiteur camerounais | Trouver une sortie et payer par Mobile Money |
| Couple, famille, groupe d'amis | Réserver pour plusieurs, avec un prix clair |
| Voyageur seul | Choisir entre rejoindre d'autres personnes ou rester seul |
| Toute personne curieuse | Découvrir de nouveaux lieux sans créer de compte |

### Acteurs du système

- **Visiteur** : consulte le site sans compte.
- **Utilisateur inscrit** : réserve, paie, annule, commente, aime et partage.
- **Guide touristique** : consulte ses visites et accompagne les visiteurs sur place.
- **Administrateur** : gère les contenus, les créneaux, les tarifs, les guides et les commentaires.

## 5. Périmètre

### Inclus dans la version 1

- Pages : Accueil, À propos, Services, Destinations, Galerie, Commentaires, FAQ.
- Fiche détaillée par lieu : origine, histoire, atouts, bienfaits, photos, carte Google Map.
- Catégories : sites naturels, lieux historiques, hôtels, restaurants.
- Comptes utilisateurs (inscription, connexion).
- Barre de recherche.
- Agent IA.
- Réservation en temps réel, liste d'attente, annulation, remboursement.
- Paiement par Mobile Money et e-mails de notification.
- Guide en option, selon les disponibilités.
- Commentaires avec « j'aime » et transfert (partage).
- Mode clair et sombre, plusieurs langues, animations en fondu.
- Espace administrateur.

### Non inclus dans la version 1

- Application mobile native.
- Réservation de chambres d'hôtel ou de tables de restaurant : ces établissements sont présentés avec leurs contacts. La réservation concerne les sites touristiques.
- Paiement par carte bancaire.

## 6. Valeur ajoutée

- Des fiches riches qui racontent chaque lieu, et pas seulement une adresse.
- Un agent IA qui répond aux questions sur les sites de Bertoua.
- Des visites en petit groupe (7 personnes au maximum), avec guide en option.
- Un paiement adapté au contexte local.

## 7. Contraintes

- **Technologies** : HTML, CSS, JavaScript, Tailwind CSS, Node.js, Supabase, LLM gratuits, Resend, Google Maps, Vercel.
- **Budget** : priorité aux offres gratuites pendant le développement. La mise en service commerciale a des coûts (voir le document 4).
- **Connexion** : le site doit rester utilisable sur un réseau mobile lent.
- **Données personnelles** : respect de la réglementation camerounaise, notamment la loi n° 2024/017 du 23 décembre 2024 (à vérifier avec une personne compétente).
- **Contenus** : photos et textes historiques utilisés avec autorisation et vérifiés.

## 8. Règles métier principales

| N° | Règle |
|----|-------|
| RM1 | 7 personnes au maximum par créneau (un site, une date, une heure). |
| RM2 | Le client indique son type de groupe : seul, couple, famille ou amis. |
| RM3 | Il choisit « accompagné » (avec des inconnus, supplément) ou « seul » (créneau privé, supplément plus élevé). |
| RM4 | Le prix dépend du nombre de personnes, plus les frais de guide s'il est demandé. |
| RM5 | Seule une réservation confirmée peut être payée, par Mobile Money. |
| RM6 | Annulation possible jusqu'à 5 heures avant la visite, avec remboursement. |
| RM7 | Une personne refusée faute de place est notifiée si une place se libère et accepte par un bouton. |

## 9. Livrables

1. Cahier des charges (ce document).
2. Document d'exigences logicielles.
3. Document de conception logicielle.
4. Spécification de déploiement.
5. Guide de développement par prompts dans VS Code.
6. Application en ligne et code source.

## 10. Risques

| Risque | Effet | Réponse |
|--------|-------|---------|
| Quota gratuit de l'IA dépassé | Agent indisponible | Limite par utilisateur, repli sur la FAQ |
| Agent IA qui invente des faits | Perte de confiance | Réponses limitées aux fiches vérifiées |
| Compte marchand Mobile Money refusé ou lent | Pas de paiement réel | Démarrer tôt, développer en mode test |
| Manque de contenus fiables | Fiches vides | Collecte sur le terrain dès le début |
| Double réservation | Plus de 7 personnes | Contrôle dans la base de données |
| Coûts d'hébergement en usage commercial | Site suspendu | Prévoir un budget mensuel |

## 11. Informations à collecter avant le développement

Lieux candidats tirés de la présentation du projet, à vérifier sur place (nom, emplacement, horaires, droits sur les photos) : parc Sembe Lecco, village artisanal, marché moderne, hôtel Mansa.

La grotte du roi Mbartoua (près de Gounté), le parc de Deng Deng et Lom Pangar sont hors de la ville : les ajouter demanderait une décision d'extension du périmètre.

- [ ] Liste réelle des sites, hôtels et restaurants, avec coordonnées GPS.
- [ ] Histoire de chaque site, avec la source (mairie, délégation du tourisme, chefferies, habitants).
- [ ] Photos autorisées.
- [ ] Tarifs en FCFA et suppléments.
- [ ] Guides disponibles et langues parlées.
- [ ] Autorisations de visite des sites.

## 12. Démarche

1. Recherche : entretiens avec des visiteurs et des opérateurs, vérification des lieux.
2. Exigences : fonctions, contraintes, critères d'acceptation.
3. Conception : maquettes et modèles UML.
4. Développement.
5. Validation : tests d'utilisation, des réservations et des réponses de l'IA.
6. Lancement pilote avec des partenaires, puis amélioration.

## 13. Critères de réussite

Le projet est réussi si un visiteur peut découvrir un site, poser une question, réserver, payer, recevoir son e-mail, puis annuler dans les délais, depuis un téléphone, en français ou en anglais.
