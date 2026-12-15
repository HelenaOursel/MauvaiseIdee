# Mauvaise Idée Studio — Atelier

Interface de pilotage de la marque : création des designs, validation, diffusion par canal, statistiques et comptes de services.

> **Deux modes** (page Paramètres) :
> - **Démo** : tout est simulé (générations, publications, ventes), sans aucun appel payant.
> - **Réel** : les dessins sont générés par l'API Recraft, l'état des comptes Recraft et Printify est lu en direct, et « Publier » crée les produits chez Printify puis les met en vente sur Etsy.
>
> Chaque mode a ses propres données : le mode réel démarre vide et les données fictives de la démo n'y apparaissent jamais. Les données sont gardées dans le navigateur (localStorage).

## Clés d'API

Les clés restent côté serveur, dans `.env.local` (jamais commité, jamais envoyé au navigateur) :

```
RECRAFT_API_TOKEN=...
PRINTIFY_API_TOKEN=...
SERPAPI_API_KEY=...   # veille Google Trends (serpapi.com, 250 recherches gratuites par mois)
PINTEREST_ACCESS_TOKEN=...   # épingles par l'API (developers.pinterest.com → ton application → Generate token)
PINTEREST_SANDBOX=1          # accès d'essai : épingles dans l'environnement de test, visibles par toi seule
```

Les images Recraft sont téléchargées dans `data/images/` (ignoré par git), car les liens Recraft expirent au bout de 24 h.

## Lancer

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:3000.

## Pages

| Page | Rôle |
|---|---|
| Atelier | Lancer un lot : type de design, collection, nombre, type de texte, styles d'illustration et typographique, idées imposées ; prompts IA visibles |
| Validation | Contrôles qualité (fichier, résolution, transparence, orthographe, doublons…), valider, régénérer ou rejeter |
| Canaux | Vue d'ensemble : statut de chaque design validé par canal, activation de nouveaux canaux. Une page par canal (`/canaux/printify`, `/canaux/etsy`…) avec sa propre configuration |
| Tendances | Veille Google Trends quotidienne : thèmes en hausse ou en baisse, recherches qui explosent, suggestions, idées envoyées à l'Atelier |
| Statistiques | Chiffre d'affaires, marge nette estimée, commandes, ventes par support, clics, performance par design |
| Styles | Bibliothèques prédéfinies : types de texte (consignes IA), styles d'illustration (Recraft), styles typographiques (aperçu en direct) |
| Comptes | Clés d'API et autorisations des services, expiration et consommation ; solde Recraft et boutiques Printify en direct |
| Paramètres | Mode démo ou réel, validation automatique selon des critères, seuils anti-doublon, valeurs par défaut de l'Atelier, plafond de dépense Recraft, sauvegarde, import et nettoyage des données |

## Types de design

| Type | Création | Fichier envoyé à Printify |
|---|---|---|
| Dessin + slogan | IA texte (concept et slogan), Recraft (dessin), composition typographique par l'application | 1 fichier : dessin et texte fusionnés |
| Dessin seul | IA texte (concept), Recraft (dessin) | 1 fichier : dessin |
| Slogan typographique | IA texte (slogan), composition typographique par l'application, sans Recraft | 1 fichier : texte vectorisé |

Le slogan n'est jamais dessiné par l'IA image : l'application le compose avec de vraies polices (`src/components/TypoArt.tsx`), ce qui évite toute faute dans le visuel. Mises en page disponibles : hiérarchie (accroche, mot fort, chute), lignes empilées, badge, ligne centrée, arc. Avec un dessin, le texte se place dessous, dessus ou en arc autour.

## Anti-doublon

Logique dans `src/lib/dedup.ts`.

- **Texte** : le personnage et le slogan sont comparés à tout le catalogue (designs rejetés compris) **avant** l'appel Recraft. La comparaison est approximative et ignore accents, ponctuation et petites variantes.
- **Image** : l'empreinte perceptuelle de l'image générée est comparée au catalogue. Une image trop proche d'une existante est régénérée automatiquement (2 tentatives), puis bloquée.
- **Exception** : un doublon n'est accepté que sur demande explicite, via « Générer quand même » dans l'Atelier ou « Autoriser ce doublon » en Validation.
- Les seuils (ressemblance des textes, tolérance des images, nombre de régénérations) se règlent dans Paramètres.

## Canaux

Le principe : tu ne gères que le design ; la fabrication, la vente, le paiement et le service client sont faits par les plateformes.
Canaux activés par défaut : **Spreadshirt** (fabrication et vente), **Adobe Stock** (licences d'images), **Pinterest** et **Instagram** (promotion).
Printify, Etsy, Amazon Merch, Redbubble et TikTok restent disponibles (« Ajouter un canal ») avec leurs réglages.

Chaque canal a sa page, dont la configuration dépend de son type :

| Type | Canaux | Configuration | Envoi en mode réel |
|---|---|---|---|
| Marketplace qui fabrique | Spreadshirt, Amazon Merch, Redbubble | Produits, prix et redevance, modèle de fiche | Assisté : PNG 4500 × 5400 px + textes |
| Banque d'images | Adobe Stock | Catégorie, modèle de titre et mots-clés (70 caractères, 49 mots-clés) | Assisté : JPEG 4000 px (ou SVG d'origine) + CSV |
| Réseau social | Pinterest | Tableau, lien, légende, hashtags | API Pinterest (sinon assisté) |
| Réseau social | Instagram | Légende, hashtags, rythme | Assisté : image 1080 × 1350 + légende |
| Fabricant | Printify | Boutique, options, supports d'impression | API Printify |
| Boutique | Etsy | Supports, modèle de fiche | Via Printify |

### Envoi assisté

Spreadshirt, Redbubble, Amazon Merch, Adobe Stock et Instagram n'ont pas d'API publique pour déposer des designs.
En mode réel, « Publier » prépare le fichier au bon format et ses textes dans `data/dossiers/<canal>/` (non versionné) ; la publication passe à « À déposer » avec quatre actions : télécharger le fichier, copier les textes, ouvrir le site, « Marquer publié » (en collant le lien de la fiche).
Pour Adobe Stock, un CSV (Filename, Title, Keywords, Category, Releases) remplit titres et mots-clés dans le portail contributeur ; la case « Créé à l'aide d'outils d'IA générative » reste à cocher à la soumission.
Le lien d'une fiche Spreadshirt collé ici sert de lien aux épingles Pinterest du design.

Pas d'automatisation par script : Redbubble bloque les navigateurs pilotés (Cloudflare) ; pour Spreadshirt, à envisager seulement si leur support confirme que c'est accepté. Shutterstock est exclu : il refuse les contenus générés par IA.

### Publication réelle : Printify → Etsy

En mode réel, « Publier » sur Printify :

1. fusionne le visuel validé (dessin, slogan ou les deux) en un PNG transparent de 4000 × 4000 px, dans le navigateur, avec les polices et le fichier Recraft intégrés (`src/lib/printfile.tsx`) ;
2. envoie ce fichier dans la médiathèque Printify, puis crée un produit par support coché et complet (modèle, fournisseur, variantes, prix), placé dans la zone d'impression ;
3. prend le titre, la description et les mots-clés dans le modèle de fiche Etsy (13 mots-clés de 20 caractères au plus) ;
4. si « Publier dans la boutique reliée » est actif et que la boutique choisie est reliée à Etsy, envoie aussitôt les supports cochés pour Etsy ; l'app vérifie toutes les 20 s que la fiche est en ligne et affiche son lien.

Sans boutique Etsy reliée, les produits restent chez Printify et la colonne Etsy explique quoi faire. Les autres canaux ne sont pas encore branchés en mode réel. Route serveur : `/api/printify/products`.

Les modèles utilisent les variables `{titre}`, `{slogan}`, `{personnage}`, `{support}`, `{collection}` et `{marque}`. La configuration des canaux est dans `src/lib/channels.ts`.

## Veille des tendances

Source : Google Trends (Recherche Google ou Google Shopping), donc indépendante des boutiques (Etsy, Amazon…). Google n'ouvre son API officielle qu'à quelques développeurs sur candidature ; l'application passe donc par SerpApi.

- Chaque thème suivi est une recherche Google (« t-shirt animaux », « art abstrait »…), modifiable dans la page.
- Évolution : moyenne des 4 dernières semaines face aux 8 précédentes, sur 12 mois.
- Coût : 1 requête par groupe de 5 thèmes, + 1 par thème avec recherches associées ; environ 4 requêtes par jour avec les thèmes par défaut.
- En mode réel, la veille se lance seule une fois par jour à l'ouverture de l'application ; le dernier rapport est gardé dans `data/trends.json`.

## Validation automatique

Désactivée par défaut. Une fois activée dans Paramètres, un design passe directement en « Validé » à la fin de sa génération si tous ses contrôles automatiques sont réussis et qu'il remplit les critères choisis : types de design concernés, doublons autorisés exclus, vectoriel uniquement, maximum par jour. Les contrôles humains (marque protégée, charte) sont alors considérés comme faits, et le design porte la mention « Validé automatiquement ». Il peut aussi être publié aussitôt sur les canaux choisis.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript.

## Structure

- `src/app/` : pages (atelier, validation, canaux, stats, styles, comptes, paramètres)
- `src/app/api/` : routes serveur (état des comptes, génération Recraft, images stockées, catalogue et produits Printify, tendances)
- `src/lib/server/services.ts` : appels Recraft et Printify, côté serveur uniquement
- `src/lib/settings.ts` : paramètres par défaut et critères de validation automatique
- `src/components/` : composants partagés (barre latérale, graphiques, aperçu des designs)
- `src/lib/store.tsx` : état et actions simulées, avec la même forme que les futurs appels d'API
- `src/lib/types.ts` : types alignés sur les futures tables PostgreSQL
- `src/lib/seed.ts` : données de démonstration

## Suite prévue

1. Brancher une IA texte pour les slogans (en mode réel, ils viennent pour l'instant d'une réserve d'exemples).
2. Relier la boutique Etsy à Printify (côté Printify), puis Pinterest et Instagram ; TikTok après l'audit.
3. Agrandissement net (Recraft, 4 unités) des dessins PNG avant impression.
4. Déplacer les données dans PostgreSQL.
