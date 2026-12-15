// Types alignés sur les futures tables PostgreSQL (designs, publications, orders…).

import type { IconName } from "./icons";

export type DesignStatus = "generation" | "a_valider" | "valide" | "rejete";
export type GenerationStep = "concept" | "image" | "detourage";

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
  character: string;
  slogan: string;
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
  ideas: string[];
  styleId: string;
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

export interface State {
  accounts: Account[];
  designs: Design[];
  batches: Batch[];
  publications: Publication[];
  orders: Order[];
  clicks: DailyClicks[];
}
