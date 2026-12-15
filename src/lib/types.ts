// Types alignés sur les futures tables PostgreSQL (designs, publications, orders…).

import type { IconName } from "./icons";

export type DesignStatus = "generation" | "a_valider" | "valide" | "rejete";
export type GenerationStep = "concept" | "image" | "detourage" | "composition";

/** Ce que contient le design : dessin + slogan, dessin seul, ou slogan seul mis en forme. */
export type DesignKind = "combo" | "illustration" | "typo";

export type CheckId =
  | "fichier"
  | "resolution"
  | "transparence"
  | "coupe"
  | "orthographe"
  | "doublon_texte"
  | "doublon_image"
  | "protege"
  | "charte";

export type ChannelId =
  | "printify"
  | "etsy"
  | "amazon"
  | "spreadshirt"
  | "redbubble"
  | "adobestock"
  | "pinterest"
  | "instagram"
  | "tiktok";

/**
 * Type de canal, qui détermine sa configuration :
 * - fabricant : imprime et expédie (Printify) ;
 * - boutique : vend des produits fabriqués par le fabricant (Etsy) ;
 * - marketplace : fabrique et vend avec son propre catalogue (Amazon Merch, Spreadshirt, Redbubble) ;
 * - social : fait la promotion (Pinterest, Instagram, TikTok).
 */
export type ChannelKind = "fabricant" | "boutique" | "marketplace" | "stock" | "social";
/** a_deposer : dossier prêt (fichier + textes), à téléverser soi-même sur le site. */
export type PublicationStatus = "non_prevu" | "a_faire" | "en_cours" | "a_deposer" | "publie" | "erreur";
export type ProductType = string; // nom du support (« T-shirt », « Mug »…)
export type ImageFormat = "vector" | "raster";

export interface Collection {
  id: string;
  name: string;
  description: string;
}

export interface Design {
  id: string; // MIS-001
  collectionId: string;
  batchId: string;
  kind: DesignKind;
  character: string; // vide pour un slogan typographique
  slogan: string; // vide pour un dessin seul
  textStyleId?: string;
  illustrationStyleId?: string;
  typoStyleId?: string;
  icon: IconName; // aperçu fictif en attendant l'illustration Recraft
  accent: string;
  status: DesignStatus;
  step?: GenerationStep;
  version: number;
  format: ImageFormat;
  createdAt: string; // ISO
  qa: Record<CheckId, boolean>;
  qaNotes: Partial<Record<CheckId, string>>;
  rejectReason?: string;
  imageHash?: string; // empreinte perceptuelle 64 bits (hex)
  duplicateAllowed?: boolean; // doublon accepté sur demande explicite
  generationNote?: string; // ex. « Image trop proche de MIS-004 : nouvelle tentative »
  live?: boolean; // généré avec les vraies API (et non simulé)
  imageFile?: string; // fichier Recraft conservé dans data/images
  creditsUsed?: number; // unités Recraft consommées
  validatedAt?: string;
  autoValidated?: boolean; // validé automatiquement selon les critères des paramètres
  autoNote?: string; // pourquoi la validation automatique n'a pas eu lieu
}

export interface Batch {
  id: string;
  createdAt: string;
  collectionId: string;
  count: number;
  kind: DesignKind;
  ideas: string[];
  textStyleId?: string;
  illustrationStyleId?: string;
  typoStyleId?: string;
  format: ImageFormat;
  removeBackground: boolean;
  forcedIdeas?: string[]; // idées imposées gardées malgré un doublon (demande explicite)
  live?: boolean; // dessins générés avec la vraie API Recraft
  skipped?: { label: string; reason: string }[]; // concepts écartés comme doublons
}

export interface Publication {
  designId: string;
  channel: ChannelId;
  status: PublicationStatus;
  updatedAt?: string;
  error?: string;
  note?: string;
  /** Produits créés chez Printify pour ce design, par support (id du support → id du produit Printify). */
  printifyIds?: Record<string, string>;
  /** Boutique Printify où ces produits ont été créés. */
  printifyShopId?: number;
  /** Lien vers la fiche en ligne (Etsy, Spreadshirt…), renvoyé par le canal ou collé à la main. */
  url?: string;
  /** Envoi assisté : fichier préparé dans data/dossiers et textes à copier. */
  dossier?: { file: string; title: string; description?: string; tags: string[] };
}

export interface Order {
  id: string;
  date: string; // YYYY-MM-DD
  designId: string;
  product: ProductType;
  price: number;
  cost: number;
  fees: number;
}

export interface DailyClicks {
  date: string;
  channel: "etsy" | "pinterest" | "instagram";
  clicks: number;
}

export interface ChannelInfo {
  id: ChannelId;
  name: string;
  kind: ChannelKind;
  role: string; // libellé court : « Production », « Vente »…
  note: string;
  description: string;
  publishMode: "api" | "manuel"; // manuel : pas d'API publique de dépôt, dossier préparé à envoyer soi-même
  limits?: { title?: number; tags?: number; tagLength?: number; description?: number; brand?: number; bullet?: number };
}

/** Modèle de fiche produit ; variables : {titre} {slogan} {personnage} {support} {collection} {marque}. */
export interface ListingTemplate {
  title: string;
  description: string;
  tags: string[];
  section?: string; // Etsy : section de la boutique
  brand?: string; // Amazon Merch : nom de marque
  bullets?: string[]; // Amazon Merch : points clés
}

/** Produit du catalogue propre à une marketplace (elle fabrique elle-même). */
export interface PodProduct {
  id: string;
  name: string;
  enabled: boolean;
  price: number; // prix de vente (€)
  royalty: number; // ce que tu touches par vente (€), selon le barème de la plateforme
}

export interface SocialTemplate {
  caption: string;
  hashtags: string[];
  board?: string; // Pinterest : tableau
  boardId?: string; // Pinterest : identifiant du tableau (API)
  link?: string; // lien de la publication si le design n'a pas encore de fiche en ligne (boutique Spreadshirt…)
  format: "2:3" | "4:5" | "1:1" | "9:16";
  perWeek: number;
  time: string; // heure de publication, « 18:30 »
  privacy?: "public" | "prive"; // TikTok
}

export interface ChannelConfig {
  enabled: boolean;
  listing?: ListingTemplate; // boutique, marketplace
  podProducts?: PodProduct[]; // marketplace
  marketplaceVisible?: boolean; // Spreadshirt : aussi sur la marketplace, pas seulement dans ta boutique
  post?: SocialTemplate; // social
  printify?: { publishToStore: boolean; hideUntilReady: boolean }; // fabricant
  stock?: { category: number; aiGenerated: boolean }; // banque d'images (Adobe Stock)
}

export type ServiceId =
  | "recraft"
  | "ia_texte"
  | "printify"
  | "etsy"
  | "pinterest"
  | "instagram"
  | "tiktok"
  | "stockage"
  | "tendances";

export type AccountStatus = "connecte" | "expire" | "limite" | "deconnecte";

export interface Account {
  id: ServiceId;
  name: string;
  category: "Création" | "Production" | "Vente" | "Social" | "Infrastructure";
  authType: "api_key" | "oauth";
  status: AccountStatus;
  purpose: string;
  accountLabel?: string; // boutique, @compte, organisation…
  secretHint?: string; // clé masquée, jamais la clé elle-même
  scopes?: string[];
  expiresAt?: string;
  lastCheck?: string;
  lastCheckOk?: boolean;
  usage?: { label: string; used: number; limit: number };
  note?: string;
  live?: boolean; // état lu en direct depuis le serveur (clé dans .env.local)
  unavailable?: boolean; // mode réel : service pas encore branché (rien à faire pour l'instant)
  balance?: number; // Recraft : unités API restantes (1 000 = 1 $)
  shops?: { id: number; title: string; sales_channel: string }[]; // Printify
  selectedShopId?: number; // Printify : boutique utilisée pour créer les produits
  boards?: { id: string; name: string }[]; // Pinterest : tableaux du compte
  sandbox?: boolean; // Pinterest : accès d'essai (épingles visibles par toi seule)
}

// ---- Bibliothèque de styles prédéfinis ----

/** Consignes données à l'IA texte pour écrire les slogans. */
export interface TextStyle {
  id: string;
  name: string;
  description: string;
  tone: string;
  instructions: string;
  maxWords: number;
  examples: string[];
}

/** Style d'illustration envoyé à Recraft. */
export interface IllustrationStyle {
  id: string;
  name: string;
  description: string;
  recraftBase: "custom" | "vector_illustration" | "digital_illustration" | "icon";
  recraftStyleId?: string; // identifiant du style personnalisé créé chez Recraft
  prompt: string;
  palette: string[];
  stroke: "fin" | "moyen" | "epais";
  /** Format préféré : SVG par défaut ; PNG pour les rendus artistiques (grain, aquarelle, dégradés). */
  format?: ImageFormat;
}

export type TypoFont = "anton" | "shrikhand" | "caveat" | "fraunces" | "bricolage";
export type TypoLayout = "hierarchie" | "empile" | "badge" | "ligne" | "arc";
export type TypoOrnament = "aucun" | "etoiles" | "soulignement" | "guillemets";
/** Place du slogan par rapport au dessin (designs « dessin + slogan »). */
export type ComboPlacement = "dessous" | "dessus" | "autour";

/** Mise en forme typographique du slogan (composée par l'application, pas par l'IA image). */
export interface TypoStyle {
  id: string;
  name: string;
  description: string;
  font: TypoFont; // police principale
  secondaryFont: TypoFont; // police de la chute (mise en page « hiérarchie »)
  layout: TypoLayout;
  uppercase: boolean;
  ink: string; // couleur principale du texte
  accent: string; // mot fort, ornements
  background: "clair" | "fonce"; // support prévu (T-shirt clair ou foncé)
  comboPlacement: ComboPlacement; // avec un dessin : texte dessous, dessus, ou en arc autour
  ornament: TypoOrnament;
}

export interface AutoValidation {
  enabled: boolean;
  kinds: DesignKind[]; // types de design concernés
  excludeAllowedDuplicates: boolean; // un doublon autorisé repasse toujours par une validation humaine
  vectorOnly: boolean; // dessins : uniquement les fichiers vectoriels
  maxPerDay: number; // 0 = sans limite
  autoPublish: ChannelId[]; // canaux publiés juste après une validation automatique
}

export interface Settings {
  demoMode: boolean; // true : tout est simulé ; false : vraies API quand elles sont branchées
  autoValidation: AutoValidation;
  dedup: { textThreshold: number; imageMaxDistance: number; imageMaxRetries: number };
  defaults: {
    kind: DesignKind;
    collectionId: string;
    count: number;
    format: ImageFormat;
    removeBackground: boolean;
  };
  recraftMaxUnitsPerBatch: number; // plafond de dépense par lot (1 000 unités = 1 $), 0 = sans plafond
}

/** Thème suivi dans la veille des tendances (une recherche Google). */
export interface TrendTheme {
  id: string;
  label: string; // « Animaux »
  query: string; // recherche Google suivie, en français : « t-shirt animaux »
  group: "sujet" | "style" | "animal";
  related: boolean; // chercher aussi les recherches associées en forte hausse (1 requête de plus)
}

export interface TrendSettings {
  themes: TrendTheme[];
  geo: string; // pays, code Google (FR)
  source: "web" | "shopping"; // Recherche Google ou Google Shopping (toutes boutiques confondues)
  autoDaily: boolean; // veille lancée automatiquement une fois par jour (mode réel)
}

export interface TrendSeries {
  themeId: string;
  query: string;
  points: { t: number; v: number }[]; // intérêt relatif 0–100, une valeur par semaine
  growth: number | null; // évolution des 4 dernières semaines face aux 8 précédentes (0,18 = +18 %)
}

export interface RisingQuery {
  seed: string; // thème de départ
  query: string;
  growthLabel: string; // « +350 % » ou « Record »
  breakout: boolean;
}

export interface TrendReport {
  runAt: string;
  geo: string;
  source: TrendSettings["source"];
  simulated?: boolean;
  series: TrendSeries[];
  rising: RisingQuery[];
  requests: number; // requêtes SerpApi consommées
  errors: string[];
}

/** Support d'impression (objet imprimé) et sa configuration Printify. */
export interface ProductConfig {
  id: string;
  name: string; // « T-shirt »
  icon: IconName;
  enabled: boolean;
  blueprintId?: number; // support du catalogue Printify
  blueprintTitle?: string;
  providerId?: number; // fournisseur d'impression
  providerTitle?: string;
  providerCountry?: string;
  colors: string[]; // couleurs proposées à la vente
  sizes: string[]; // tailles ou formats proposés
  variantIds: number[]; // variantes Printify correspondantes
  printArea?: { width: number; height: number; position?: string }; // zone d'impression avant, en px
  price: number; // prix de vente TTC (€)
  cost: number; // coût de production estimé (€), visible dans Printify à la création du produit
  kinds: DesignKind[]; // types de design imprimables sur ce support
}

/** Données propres à un mode : la démo et le mode réel ont chacun les leurs. */
export interface DataSet {
  designs: Design[];
  batches: Batch[];
  publications: Publication[];
  orders: Order[];
  clicks: DailyClicks[];
}

export interface State {
  settings: Settings;
  products: ProductConfig[];
  trends: TrendSettings;
  channelConfigs: Record<ChannelId, ChannelConfig>;
  /** Version de l'organisation des canaux appliquée (voir CHANNEL_SETUP). */
  channelSetup?: number;
  /** Supports envoyés sur chaque canal (ids de ProductConfig). */
  channelProducts: Partial<Record<ChannelId, string[]>>;
  /** Mode auquel appartiennent les données ci-dessous. */
  dataMode?: "demo" | "real";
  /** Données de l'autre mode, mises de côté jusqu'au prochain changement de mode. */
  inactive?: DataSet;
  textStyles: TextStyle[];
  illustrationStyles: IllustrationStyle[];
  typoStyles: TypoStyle[];
  accounts: Account[];
  designs: Design[];
  batches: Batch[];
  publications: Publication[];
  orders: Order[];
  clicks: DailyClicks[];
}
