# Mauvaise Idée Studio — Atelier

Interface de pilotage de la marque : création des designs, validation, diffusion par canal, statistiques et comptes de services.

> **Version démo** : les générations Recraft, les publications et les ventes sont simulées. Les données sont gardées dans le navigateur (localStorage). Le lien « Réinitialiser la démo » remet les données de départ.

## Lancer

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:3000.

## Pages

| Page | Rôle |
|---|---|
| Atelier | Lancer un lot : collection, nombre de designs, idées imposées, style et format Recraft |
| Validation | Contrôles qualité (fichier, résolution, transparence, orthographe, doublons…), valider, régénérer ou rejeter |
| Canaux | Statut de chaque design validé sur Printify, Etsy, Pinterest, Instagram et TikTok |
| Statistiques | Chiffre d'affaires, marge nette estimée, commandes, ventes par support, clics, performance par design |
| Comptes | Clés d'API et autorisations des services, expiration et consommation |

## Anti-doublon

Logique dans `src/lib/dedup.ts`.

- **Texte** : le personnage et le slogan sont comparés à tout le catalogue (designs rejetés compris) **avant** l'appel Recraft. La comparaison est approximative et ignore accents, ponctuation et petites variantes.
- **Image** : l'empreinte perceptuelle de l'image générée est comparée au catalogue. Une image trop proche d'une existante est régénérée automatiquement (2 tentatives), puis bloquée.
- **Exception** : un doublon n'est accepté que sur demande explicite, via « Générer quand même » dans l'Atelier ou « Autoriser ce doublon » en Validation.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript.

## Structure

- `src/app/` : pages (atelier, validation, canaux, stats, comptes)
- `src/components/` : composants partagés (barre latérale, graphiques, aperçu des designs)
- `src/lib/store.tsx` : état et actions simulées, avec la même forme que les futurs appels d'API
- `src/lib/types.ts` : types alignés sur les futures tables PostgreSQL
- `src/lib/seed.ts` : données de démonstration

## Suite prévue

1. Brancher l'API Recraft (génération, vectorisation, détourage).
2. Déplacer les données dans PostgreSQL, et les clés côté serveur.
3. Connecter Printify et Etsy, puis Pinterest et Instagram ; TikTok après l'audit.
