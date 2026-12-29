# VisitBertoua AI : Document d'exigences logicielles

**Phase 2 : Planification.** Que doit-on faire exactement ?

Version 1.0, 26 décembre 2026. Référence : `01-cahier-des-charges.md`.

Priorités : **E** = essentielle, **I** = importante, **S** = souhaitable.

## 1. Exigences fonctionnelles

### 1.1 Navigation et pages

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-01 | La barre de navigation affiche le logo, le nom du site, une barre de recherche au centre, les liens Accueil, À propos, Services, Destinations, Galerie, Commentaires, et les boutons Login et SignUp. | E |
| EF-02 | Sur mobile, les liens passent dans un menu repliable. | E |
| EF-03 | La page d'accueil présente la ville, des destinations vedettes et un bouton « Réserver ». | E |
| EF-04 | La page Services décrit les visites guidées, les formules et les conditions. | I |
| EF-05 | La page Destinations liste les lieux avec un filtre par catégorie. | E |
| EF-06 | La recherche trouve un lieu par son nom ou sa description. | I |
| EF-07 | La page Galerie affiche les photos avec agrandissement. | I |
| EF-08 | La page À propos présente le projet. | S |

### 1.2 Fiches des lieux

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-10 | Chaque site affiche son origine, son histoire, ses atouts, ses bienfaits, ses photos et ses informations pratiques (horaires, contacts). | E |
| EF-11 | Chaque site touristique affiche une carte Google Map de son emplacement. | E |
| EF-12 | Les hôtels et restaurants affichent description, contacts, photos et carte. | I |

### 1.3 Comptes

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-20 | Inscription avec nom, e-mail, mot de passe et téléphone. | E |
| EF-21 | L'adresse e-mail est vérifiée. | E |
| EF-22 | Connexion, déconnexion et réinitialisation du mot de passe. | E |
| EF-23 | Page « Mes réservations » avec le statut de chacune. | E |
| EF-24 | L'utilisateur peut demander la suppression de son compte. | I |

### 1.4 Réservation

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-30 | Seul un utilisateur connecté réserve. Un visiteur est renvoyé vers la connexion. | E |
| EF-31 | Le formulaire demande : site, date, heure, type de groupe, nombre de personnes, formule, guide (option). | E |
| EF-32 | Types de groupe : seul (1), couple (2), famille (2 à 7), amis (2 à 7). | E |
| EF-33 | Formules : « accompagné » (créneau partagé avec des inconnus) ou « seul » (créneau privé pour vous ou votre groupe). | E |
| EF-34 | Les places restantes et le prix total s'affichent avant validation et se mettent à jour en temps réel. | E |
| EF-35 | Un créneau accepte 7 personnes au maximum, même si plusieurs clients valident en même temps. | E |
| EF-36 | Si les places suffisent, la réservation est confirmée et les places sont bloquées 30 minutes en attente de paiement. | E |
| EF-37 | Sans paiement dans les 30 minutes, la réservation expire et les places sont libérées. | E |
| EF-38 | Si les places manquent, la demande est refusée pour le moment et placée en liste d’attente ; le client en est informé et peut s’en retirer. | E |
| EF-38b | En cas de refus, le site propose aussi d'autres dates ou d'autres lieux disponibles. | I |
| EF-39 | Quand des places se libèrent, la première personne compatible de la liste reçoit une notification avec un bouton « Accepter ». | E |
| EF-40 | L'offre est valable 2 heures (ou jusqu'au début de la visite), puis passe à la personne suivante. | E |

Les durées de 30 minutes et 2 heures sont des valeurs proposées, modifiables par l'administrateur.

### 1.5 Tarification

`total = prix par personne × nombre de personnes + supplément de la formule + frais de guide (si demandé)`

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-45 | Le supplément « seul » (privé) est plus élevé que le supplément « accompagné ». | E |
| EF-46 | Le prix par personne, les frais de guide et les suppléments sont réglables par l'administrateur pour chaque site. | E |
| EF-47 | Le serveur calcule le prix. Le navigateur ne fait que l'afficher. | E |

Exemple avec des montants fictifs (5 000 FCFA par personne, supplément accompagné 1 000, supplément privé 8 000) :

| Cas | Calcul | Total |
|-----|--------|-------|
| 1 personne, accompagné | 5 000 + 1 000 | 6 000 FCFA |
| 1 personne, seule (privé) | 5 000 + 8 000 | 13 000 FCFA |
| 4 personnes, accompagné | 20 000 + 1 000 | 21 000 FCFA |
| 4 personnes, accompagné, avec guide (3 000) | 20 000 + 1 000 + 3 000 | 24 000 FCFA |

### 1.6 Paiement, annulation, remboursement

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-50 | Une réservation confirmée se paie par MTN Mobile Money ou Orange Money. | E |
| EF-51 | La réservation passe à « payée » seulement après vérification par le serveur auprès du prestataire. | E |
| EF-52 | L'annulation est possible si la visite commence dans 5 heures ou plus (heure du Cameroun). | E |
| EF-53 | Une annulation acceptée d'une réservation payée déclenche le remboursement. | E |
| EF-54 | Un remboursement échoué est signalé à l'administrateur. | E |
| EF-55 | Si l'organisateur annule une visite, le client est remboursé, quel que soit le délai. | I |
| EF-56 | La règle des 5 heures est affichée avant le paiement. | E |

### 1.7 Notifications par e-mail (Resend)

| ID | Événement | Priorité |
|----|-----------|----------|
| EF-60 | Réservation confirmée, avec référence et lien de paiement | E |
| EF-61 | Paiement reçu | E |
| EF-62 | Demande refusée faute de place | E |
| EF-63 | Place disponible, avec bouton « Accepter » | E |
| EF-64 | Annulation et état du remboursement | E |
| EF-65 | Nom et contact du guide attribué | I |

Le bouton d'acceptation ouvre une page de confirmation. L'acceptation n'a lieu qu'après un clic sur cette page, pour éviter qu'un antivirus de messagerie ne la valide en ouvrant le lien.

### 1.8 Guides

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-70 | Le client peut demander un guide, proposé seulement si un guide est disponible pour le créneau. Ce guide l'accueille sur place. | E |
| EF-71 | Le guide voit ses visites, l'heure, le nombre de personnes et les contacts utiles. | I |

### 1.9 Agent IA et FAQ

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-80 | L'utilisateur inscrit pose des questions à l'agent IA sur les sites de Bertoua. | E |
| EF-81 | L'agent s'appuie sur les fiches et la FAQ. Sans information, il le dit et n'invente pas. | E |
| EF-82 | L'agent répond dans la langue de la question. | I |
| EF-83 | L'agent ne peut ni réserver, ni payer, ni annuler, ni lire les données des autres. | E |
| EF-84 | Le nombre de questions par utilisateur est limité (proposé : 10 par jour). | E |
| EF-85 | La FAQ est consultable sans compte. | E |

### 1.10 Commentaires

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-90 | Tout le monde lit les avis (note de 1 à 5 et commentaire) ; il faut un compte pour publier. | E |
| EF-91 | Un utilisateur aime un commentaire une seule fois et peut retirer son « j'aime ». | I |
| EF-92 | Un commentaire peut être transféré (lien, WhatsApp, partage du téléphone). | I |
| EF-93 | L'auteur modifie ou supprime son commentaire ; l'administrateur peut le masquer. | I |

### 1.11 Interface

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-95 | Mode clair et sombre, avec mémorisation du choix. | I |
| EF-96 | Français et anglais à la version 1 ; d'autres langues ajoutables sans modifier les pages. | I |
| EF-97 | Défilement fluide et apparition en fondu sur chaque page. | I |

### 1.12 Administration

| ID | Exigence | Priorité |
|----|----------|----------|
| EF-100 | Gérer lieux, photos, traductions et FAQ. | E |
| EF-101 | Gérer créneaux, tarifs et guides. | E |
| EF-102 | Consulter réservations, paiements et remboursements ; modérer les commentaires. | E |

## 2. États d'une réservation

| État | Signification | États suivants |
|------|---------------|----------------|
| `attente_paiement` | Confirmée, places bloquées | `payee`, `expiree`, `annulee` |
| `payee` | Paiement vérifié | `annulee`, `terminee` |
| `liste_attente` | Refusée faute de place | `offre_envoyee`, `annulee`, `expiree` |
| `offre_envoyee` | Places proposées | `attente_paiement`, `expiree`, `annulee` |
| `annulee` | Annulée | aucun |
| `expiree` | Délai dépassé | aucun |
| `terminee` | Visite effectuée | aucun |

Le remboursement est suivi à part : `en_cours`, `effectue`, `echec`.

## 3. Exigences non fonctionnelles

| ID | Exigence |
|----|----------|
| ENF-01 | Performance : contenu principal affiché en moins de 3 secondes sur un réseau mobile moyen. |
| ENF-02 | Responsive : utilisable à partir de 360 px de large. |
| ENF-03 | Sécurité : HTTPS, clés secrètes côté serveur uniquement, règles d'accès (RLS) sur toutes les tables. |
| ENF-04 | Fiabilité : pas de dépassement de capacité ni de double paiement. |
| ENF-05 | Accessibilité : contrastes lisibles, navigation au clavier, textes alternatifs, animations réduites si l'utilisateur le demande. |
| ENF-06 | Confidentialité : collecte minimale, politique de confidentialité publiée. |
| ENF-07 | Référencement : titre et description uniques par page, plan du site. |
| ENF-08 | Compatibilité : Chrome, Firefox, Safari, Edge récents. |

## 4. Cas d'utilisation principal : réserver

1. L'utilisateur ouvre la fiche d'un site et clique sur « Réserver ».
2. Il se connecte si nécessaire.
3. Il choisit date, heure, type de groupe, nombre et formule.
4. Le site affiche les places restantes et le total.
5. Il valide. Le serveur vérifie la capacité.
6. La réservation est confirmée et un e-mail est envoyé.
7. Il paie par Mobile Money et valide sur son téléphone.
8. Le serveur vérifie le paiement et envoie le reçu.

**Variante (complet)** : à l'étape 5, la demande est refusée pour le moment et placée en liste d’attente.

## 5. Critères de recette

| ID | Scénario | Résultat attendu |
|----|----------|------------------|
| R-01 | 5 places prises, demande de 3 | Refus et liste d'attente |
| R-02 | Deux clients prennent en même temps les dernières places | Un seul est accepté |
| R-03 | Formule privée sur un créneau déjà occupé | Refus |
| R-04 | Formule privée acceptée, puis autre demande | Créneau complet |
| R-05 | Annulation 5 h 01 avant | Acceptée et remboursement lancé |
| R-06 | Annulation 4 h 59 avant | Refusée |
| R-07 | Pas de paiement après 30 minutes | Expiration et places libérées |
| R-08 | Place libérée avec liste d'attente | E-mail avec bouton « Accepter » |
| R-09 | Même notification de paiement reçue deux fois | Un seul paiement enregistré |
| R-10 | Question sur un lieu absent des fiches | L'agent dit qu'il ne sait pas |
