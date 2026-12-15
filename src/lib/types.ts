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

export type ChannelId = "printify" | "etsy" | "pinterest" | "instagram" | "tiktok";
export type PublicationStatus = "non_prevu" | "a_faire" | "en_cours" | "publie" | "erreur";
export type ProductType = "T-shirt" | "Mug" | "Affiche";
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
  skipped?: { label: string; reason: string }[]; // concepts écartés comme doublons
}

export interface Publication {
  designId: string;
  channel: ChannelId;
  status: PublicationStatus;
  updatedAt?: string;
  error?: string;
  note?: string;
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
  role: "Production" | "Vente" | "Social";
  connected: boolean;
  note: string;
}

export type ServiceId =
  | "recraft"
  | "ia_texte"
  | "printify"
  | "etsy"
  | "pinterest"
  | "instagram"
  | "tiktok"
  | "stockage";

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

export interface State {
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
