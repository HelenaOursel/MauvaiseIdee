import { ACCENTS, PRODUCTS, etsyFees } from "./data";
import { animalIcon } from "./icons";
import { DEFAULT_ILLUSTRATION_STYLES, DEFAULT_TEXT_STYLES, DEFAULT_TYPO_STYLES } from "./styles";
import { randomHash } from "./dedup";
import { DEFAULT_SETTINGS } from "./settings";
import { DEFAULT_CHANNEL_PRODUCTS, DEFAULT_PRODUCTS } from "./products";
import { DEFAULT_TRENDS } from "./trends";
import { DEFAULT_CHANNEL_CONFIGS } from "./channels";
import type { Account, CheckId, DailyClicks, Design, Order, ProductType, Publication, State } from "./types";

// Générateur pseudo-aléatoire déterministe : la démo est identique à chaque réinitialisation.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysAgo(n: number, from = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() - n);
  return d;
}

export const allChecks = (ok = true): Record<CheckId, boolean> => ({
  fichier: ok,
  resolution: ok,
  transparence: ok,
  coupe: ok,
  orthographe: ok,
  doublon_texte: ok,
  doublon_image: ok,
  protege: ok,
  charte: ok,
});

const PILOT = [
  { character: "Raton laveur au bureau", slogan: "Je gère. Enfin presque.", weight: 3 },
  { character: "Chat en pyjama", slogan: "Pas disponible aujourd'hui.", weight: 4 },
  { character: "Grenouille épuisée", slogan: "Niveau énergie : marécage.", weight: 2.5 },
  { character: "Pigeon en costume", slogan: "Cadre supérieur du trottoir.", weight: 2 },
  { character: "Capybara en vacances", slogan: "Rien ne presse. Surtout pas moi.", weight: 3 },
  { character: "Poulpe débordé", slogan: "Trop de choses en même temps.", weight: 0 },
];

export function buildAccounts(): Account[] {
  const inDays = (n: number) => daysAgo(-n).toISOString();
  return [
    {
      id: "recraft",
      name: "Recraft",
      category: "Création",
      authType: "api_key",
      status: "connecte",
      purpose: "Génération des illustrations, vectorisation, détourage",
      accountLabel: "Organisation : Mauvaise Idée Studio",
      secretHint: "rc-••••••••a91f",
      lastCheck: daysAgo(0).toISOString(),
      lastCheckOk: true,
      usage: { label: "Crédits API ce mois", used: 1240, limit: 2000 },
    },
    {
      id: "ia_texte",
      name: "OpenAI (texte)",
      category: "Création",
      authType: "api_key",
      status: "connecte",
      purpose: "Concepts, slogans, descriptions et mots-clés",
      secretHint: "sk-••••••••7c2e",
      lastCheck: daysAgo(0).toISOString(),
      lastCheckOk: true,
      usage: { label: "Budget mensuel (€)", used: 4, limit: 15 },
    },
    {
      id: "printify",
      name: "Printify",
      category: "Production",
      authType: "api_key",
      status: "connecte",
      purpose: "Création des produits, maquettes et fabrication",
      accountLabel: "Boutique liée : MauvaiseIdeeStudio (Etsy)",
      secretHint: "eyJ0••••••••Qk9",
      expiresAt: inDays(204),
      lastCheck: daysAgo(1).toISOString(),
      lastCheckOk: true,
      note: "Les jetons Printify expirent au bout d'un an.",
    },
    {
      id: "etsy",
      name: "Etsy",
      category: "Vente",
      authType: "oauth",
      status: "connecte",
      purpose: "Fiches produits, commandes et ventes",
      accountLabel: "Boutique : MauvaiseIdeeStudio",
      scopes: ["listings_w", "listings_r", "transactions_r", "shops_r"],
      expiresAt: inDays(58),
      lastCheck: daysAgo(0).toISOString(),
      lastCheckOk: true,
    },
    {
      id: "pinterest",
      name: "Pinterest",
      category: "Social",
      authType: "oauth",
      status: "connecte",
      purpose: "Création des épingles et des tableaux",
      accountLabel: "@mauvaiseideestudio",
      scopes: ["boards:write", "pins:write"],
      expiresAt: inDays(21),
      lastCheck: daysAgo(2).toISOString(),
      lastCheckOk: true,
    },
    {
      id: "instagram",
      name: "Instagram",
      category: "Social",
      authType: "oauth",
      status: "expire",
      purpose: "Préparation et publication des posts",
      accountLabel: "@mauvaiseidee.studio (compte professionnel)",
      scopes: ["instagram_content_publish"],
      expiresAt: daysAgo(3).toISOString(),
      lastCheck: daysAgo(3).toISOString(),
      lastCheckOk: false,
      note: "Jeton expiré : reconnecte le compte pour reprendre les publications.",
    },
    {
      id: "tiktok",
      name: "TikTok",
      category: "Social",
      authType: "oauth",
      status: "limite",
      purpose: "Vidéos courtes",
      accountLabel: "@mauvaiseidee",
      scopes: ["video.publish"],
      lastCheck: daysAgo(5).toISOString(),
      lastCheckOk: true,
      note: "Application non auditée : les publications restent privées.",
    },
    {
      id: "stockage",
      name: "Stockage S3",
      category: "Infrastructure",
      authType: "api_key",
      status: "deconnecte",
      purpose: "Fichiers maîtres, variantes et exports d'impression",
      note: "À configurer avant de brancher les vraies générations.",
    },
    {
      id: "tendances",
      name: "Google Trends (SerpApi)",
      category: "Création",
      authType: "api_key",
      status: "deconnecte",
      purpose: "Veille quotidienne des tendances de recherche, toutes boutiques confondues",
      note: "Crée un compte gratuit sur serpapi.com (250 recherches par mois), puis ajoute SERPAPI_API_KEY dans .env.local.",
    },
  ];
}

export function buildSeed(): State {
  const rnd = mulberry32(42);
  const now = new Date();

  const pilotText = ["autoderision", "autoderision", "jeu-de-mots", "bureau", "autoderision", "bureau"];
  const pilotTypo = ["bloc-gras", "manuscrit", "bloc-gras", "editorial", "badge-retro", "bloc-gras"];
  const designs: Design[] = PILOT.map((p, i) => ({
    id: `MIS-${String(i + 1).padStart(3, "0")}`,
    collectionId: "animaux",
    batchId: "LOT-001",
    kind: "combo",
    textStyleId: pilotText[i],
    illustrationStyleId: "mis-trait-epais",
    typoStyleId: pilotTypo[i],
    character: p.character,
    slogan: p.slogan,
    icon: animalIcon(p.character),
    accent: ACCENTS[i % ACCENTS.length],
    status: "valide",
    version: 1,
    format: "vector",
    createdAt: daysAgo(62 - i).toISOString(),
    qa: allChecks(),
    qaNotes: {},
    imageHash: randomHash(rnd),
  }));

  designs.push(
    {
      id: "MIS-007",
      collectionId: "animaux",
      batchId: "LOT-002",
      kind: "combo",
      textStyleId: "autoderision",
      illustrationStyleId: "mis-trait-epais",
      typoStyleId: "manuscrit",
      character: "Escargot sportif",
      slogan: "Je suis dans les temps.",
      icon: animalIcon("Escargot"),
      accent: ACCENTS[0],
      status: "a_valider",
      version: 1,
      format: "vector",
      createdAt: daysAgo(1).toISOString(),
      qa: { ...allChecks(), protege: false, charte: false },
      qaNotes: {},
      imageHash: randomHash(rnd),
    },
    {
      id: "MIS-008",
      collectionId: "animaux",
      batchId: "LOT-002",
      kind: "combo",
      textStyleId: "jeu-de-mots",
      illustrationStyleId: "mis-trait-epais",
      typoStyleId: "bloc-gras",
      character: "Canard boudeur",
      slogan: "Ça ne casse pas trois pattes à un canard",
      icon: animalIcon("Canard"),
      accent: ACCENTS[1],
      status: "a_valider",
      version: 1,
      format: "vector",
      createdAt: daysAgo(1).toISOString(),
      qa: { ...allChecks(), orthographe: false, resolution: false, protege: false, charte: false },
      qaNotes: { orthographe: "Ponctuation finale manquante", resolution: "3 072 px détectés" },
      imageHash: randomHash(rnd),
    },
    {
      id: "MIS-009",
      collectionId: "animaux",
      batchId: "LOT-002",
      kind: "combo",
      textStyleId: "autoderision",
      illustrationStyleId: "mis-trait-epais",
      typoStyleId: "badge-retro",
      character: "Lama blasé",
      slogan: "J'ai connu mieux.",
      icon: animalIcon("Lama"),
      accent: ACCENTS[2],
      status: "rejete",
      version: 1,
      format: "vector",
      createdAt: daysAgo(1).toISOString(),
      qa: { ...allChecks(), protege: false, charte: false },
      qaNotes: {},
      imageHash: randomHash(rnd),
      rejectReason: "Trop proche d'un mème existant",
    },
    {
      id: "MIS-010",
      collectionId: "animaux",
      batchId: "LOT-002",
      kind: "typo",
      textStyleId: "deux-temps",
      typoStyleId: "hierarchie-contraste",
      character: "",
      slogan: "Ce n'est pas ma faute. C'est mon horoscope.",
      icon: "font",
      accent: ACCENTS[0],
      status: "a_valider",
      version: 1,
      format: "vector",
      createdAt: daysAgo(1).toISOString(),
      qa: { ...allChecks(), protege: false, charte: false },
      qaNotes: {},
    },
  );

  const iso = (n: number) => daysAgo(n).toISOString();
  const publications: Publication[] = [];
  const pub = (designId: string, channel: Publication["channel"], status: Publication["status"], ago = 50, error?: string) =>
    publications.push({ designId, channel, status, updatedAt: iso(ago), error });

  for (const d of designs.slice(0, 6)) {
    const n = Number(d.id.slice(4));
    pub(d.id, "printify", "publie", 60 - n);
    pub(d.id, "etsy", n === 6 ? "a_faire" : "publie", 59 - n);
    pub(d.id, "pinterest", n <= 4 ? "publie" : n === 5 ? "erreur" : "a_faire", 55 - n, n === 5 ? "Image refusée : ratio 2:3 attendu" : undefined);
    pub(d.id, "instagram", n <= 2 ? "publie" : "a_faire", 40);
    pub(d.id, "tiktok", "non_prevu");
  }

  // Ventes : démarrent ~58 jours avant aujourd'hui, en légère croissance.
  const orders: Order[] = [];
  const products: [ProductType, number][] = [
    ["T-shirt", 0.45],
    ["Mug", 0.35],
    ["Affiche", 0.2],
  ];
  const totalW = PILOT.reduce((s, p) => s + p.weight, 0);
  let seq = 1;
  for (let ago = 58; ago >= 0; ago--) {
    const growth = 0.6 + (58 - ago) / 40;
    const weekend = [0, 6].includes(daysAgo(ago, now).getDay()) ? 1.4 : 1;
    const expected = growth * weekend * 1.6;
    const count = Math.floor(expected + rnd() * 2 - 0.6);
    for (let k = 0; k < count; k++) {
      let r = rnd() * totalW;
      const idx = PILOT.findIndex((p) => (r -= p.weight) < 0);
      let pr = rnd();
      const product = products.find(([, w]) => (pr -= w) < 0)?.[0] ?? "Mug";
      const { price, cost } = PRODUCTS[product];
      orders.push({
        id: `CMD-${String(seq++).padStart(4, "0")}`,
        date: dayKey(daysAgo(ago, now)),
        designId: `MIS-${String((idx < 0 ? 0 : idx) + 1).padStart(3, "0")}`,
        product,
        price,
        cost,
        fees: etsyFees(price),
      });
    }
  }

  const clicks: DailyClicks[] = [];
  for (let ago = 89; ago >= 0; ago--) {
    const date = dayKey(daysAgo(ago, now));
    const live = ago <= 58 ? 1 + (58 - ago) / 50 : 0;
    clicks.push({ date, channel: "etsy", clicks: Math.round(live * (30 + rnd() * 30)) });
    clicks.push({ date, channel: "pinterest", clicks: Math.round(live * (12 + rnd() * 25)) });
    clicks.push({ date, channel: "instagram", clicks: ago <= 40 ? Math.round(live * (4 + rnd() * 12)) : 0 });
  }

  return {
    settings: DEFAULT_SETTINGS,
    products: DEFAULT_PRODUCTS,
    trends: DEFAULT_TRENDS,
    channelConfigs: DEFAULT_CHANNEL_CONFIGS,
    channelProducts: DEFAULT_CHANNEL_PRODUCTS,
    textStyles: DEFAULT_TEXT_STYLES,
    illustrationStyles: DEFAULT_ILLUSTRATION_STYLES,
    typoStyles: DEFAULT_TYPO_STYLES,
    accounts: buildAccounts(),
    designs,
    batches: [
      {
        id: "LOT-001",
        createdAt: daysAgo(62).toISOString(),
        collectionId: "animaux",
        count: 6,
        kind: "combo",
        ideas: [],
        textStyleId: "autoderision",
        illustrationStyleId: "mis-trait-epais",
        typoStyleId: "bloc-gras",
        format: "vector",
        removeBackground: true,
      },
      {
        id: "LOT-002",
        createdAt: daysAgo(1).toISOString(),
        collectionId: "animaux",
        count: 4,
        kind: "combo",
        ideas: [],
        textStyleId: "autoderision",
        illustrationStyleId: "mis-trait-epais",
        typoStyleId: "bloc-gras",
        format: "vector",
        removeBackground: true,
      },
    ],
    publications,
    orders,
    clicks,
  };
}
