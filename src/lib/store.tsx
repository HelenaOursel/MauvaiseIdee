"use client";

// Magasin de démonstration : tout est simulé côté navigateur et conservé dans le localStorage.
// Les actions ont la même forme que les futurs appels d'API (Recraft, Printify, Etsy…),
// pour pouvoir remplacer la simulation sans toucher aux pages.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ACCENTS, BRAND, CONCEPT_POOL, collectionName } from "./data";
import { animalIcon } from "./icons";
import {
  dedupConfig,
  setDedupConfig,
  describeHit,
  findConceptDuplicate,
  findImageDuplicate,
  mockImageHash,
  randomHash,
  type Concept,
} from "./dedup";
import { sloganIssue } from "./qa";
import {
  DEFAULT_ILLUSTRATION_STYLES,
  DEFAULT_TEXT_STYLES,
  DEFAULT_TYPO_STYLES,
  DEMO_SLOGANS,
  buildRecraftPrompt,
  hasDrawing,
  hasSlogan,
  stepsFor,
} from "./styles";
import type { StatusResponse } from "@/app/api/status/route";
import { allChecks, buildAccounts, buildSeed } from "./seed";
import { DEFAULT_CHANNEL_PRODUCTS, DEFAULT_PRODUCTS, productMissing } from "./products";
import { DEFAULT_TRENDS, mockReport } from "./trends";
import {
  CHANNEL_SETUP,
  DEFAULT_CHANNEL_CONFIGS,
  RETIRED_CHANNELS,
  applyChannelSetup,
  channelInfo,
  dependsOnPrintify,
  enabledChannels,
  fillTemplate,
  mergeChannelConfigs,
  printifySupportsFor,
  supportNamesFor,
} from "./channels";
import type { CreateResult, ProductState } from "@/app/api/printify/products/route";
import { DEFAULT_SETTINGS, MANUAL_CHECKS, autoValidationIssue, mergeSettings } from "./settings";
import type {
  Account,
  Batch,
  ChannelConfig,
  DataSet,
  ChannelId,
  Design,
  DesignKind,
  IllustrationStyle,
  ImageFormat,
  ProductConfig,
  Publication,
  ServiceId,
  Settings,
  State,
  TextStyle,
  TrendReport,
  TrendSettings,
  TypoStyle,
} from "./types";

const STORAGE_KEY = "mis-demo-state-v3";

export interface LaunchOptions {
  collectionId: string;
  kind: DesignKind;
  count: number;
  ideas: string[];
  textStyleId?: string;
  illustrationStyleId?: string;
  typoStyleId?: string;
  format: ImageFormat;
  removeBackground: boolean;
  /** Dessins générés avec la vraie API Recraft (consomme des unités). */
  live?: boolean;
  /** Idées imposées à générer même si elles ressemblent à un design existant (demande explicite). */
  forcedIdeas?: string[];
}

interface Actions {
  launchBatch: (o: LaunchOptions) => string;
  updateSlogan: (id: string, slogan: string) => void;
  toggleManualCheck: (id: string, check: "protege" | "charte") => void;
  validate: (id: string) => void;
  reject: (id: string, reason: string) => void;
  restore: (id: string) => void;
  regenerate: (id: string) => void;
  allowDuplicate: (id: string) => void;
  publish: (designId: string, channel: ChannelId) => void;
  publishAll: (channel: ChannelId) => void;
  plan: (designId: string, channel: ChannelId) => void;
  /** Envoi assisté : le dossier a été déposé à la main sur le site ; lien de la fiche facultatif. */
  markPublished: (designId: string, channel: ChannelId, url?: string) => void;
  testAccount: (id: ServiceId) => void;
  connectAccount: (id: ServiceId, secret?: string) => void;
  disconnectAccount: (id: ServiceId) => void;
  selectPrintifyShop: (shopId: number) => void;
  refreshLiveStatus: () => Promise<void>;
  saveTextStyle: (s: TextStyle) => void;
  deleteTextStyle: (id: string) => void;
  saveIllustrationStyle: (s: IllustrationStyle) => void;
  deleteIllustrationStyle: (id: string) => void;
  saveTypoStyle: (s: TypoStyle) => void;
  deleteTypoStyle: (id: string) => void;
  resetDemo: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  /** Applique la validation automatique aux designs en attente ; renvoie le nombre de designs validés. */
  applyAutoValidation: () => number;
  deleteRejected: () => void;
  /** Supprime designs, lots, publications, commandes et stats ; garde styles, comptes et paramètres. */
  startFresh: () => void;
  restoreDefaultStyles: () => void;
  importState: (data: unknown) => string | null;
  saveProduct: (p: ProductConfig) => void;
  deleteProduct: (id: string) => void;
  toggleChannelProduct: (channel: ChannelId, productId: string) => void;
  restoreDefaultProducts: () => void;
  updateTrends: (patch: Partial<TrendSettings>) => void;
  updateChannelConfig: (id: ChannelId, patch: Partial<ChannelConfig>) => void;
  /** Lance la veille Google Trends maintenant (mode réel ; consomme des recherches SerpApi). */
  runTrends: () => Promise<void>;
}

/** Veille des tendances : dernier rapport (serveur en mode réel, simulé en démo), non enregistré dans le navigateur. */
interface TrendsInfo {
  trendReport: TrendReport | null;
  trendsRunning: boolean;
  trendsError: string | null;
}

/** Passe un design en « validé » et prépare ses publications. */
function withValidation(s: State, id: string, auto = false): State {
  const designs = s.designs.map((d) => {
    if (d.id !== id) return d;
    const next: Design = { ...d, status: "valide", validatedAt: nowIso(), autoValidated: auto || undefined, autoNote: undefined };
    if (!auto) return next;
    const qa = { ...next.qa };
    const qaNotes = { ...next.qaNotes };
    MANUAL_CHECKS.forEach((c) => {
      if (!qa[c]) qaNotes[c] = "Considéré comme fait (validation automatique)";
      qa[c] = true;
    });
    return { ...next, qa, qaNotes };
  });
  let publications = s.publications;
  const set = (channel: ChannelId, status: Publication["status"]) => {
    const exists = publications.some((p) => p.designId === id && p.channel === channel);
    publications = exists
      ? publications.map((p) => (p.designId === id && p.channel === channel ? { ...p, status, updatedAt: nowIso() } : p))
      : [...publications, { designId: id, channel, status, updatedAt: nowIso() }];
  };
  // Une publication à faire par canal activé ; TikTok reste à la main (visibilité privée tant que l'app n'est pas auditée).
  enabledChannels(s.channelConfigs).forEach((c) => set(c.id, c.id === "tiktok" ? "non_prevu" : "a_faire"));
  return { ...s, designs, publications };
}

/** Styles enregistrés avant l'ajout du format : format d'origine pour les styles connus, ajout de l'aquarelle. */
function migrateIllustrationStyles(saved?: IllustrationStyle[]): IllustrationStyle[] {
  if (!saved) return DEFAULT_ILLUSTRATION_STYLES;
  if (saved.some((s) => s.format)) return saved;
  const known = new Map(DEFAULT_ILLUSTRATION_STYLES.map((s) => [s.id, s]));
  const updated = saved.map((s) => ({ ...s, format: known.get(s.id)?.format ?? ("vector" as const) }));
  const missing = DEFAULT_ILLUSTRATION_STYLES.filter((d) => d.id === "aquarelle" && !saved.some((s) => s.id === d.id));
  return [...updated, ...missing];
}

const EMPTY_DATA = (): DataSet => ({ designs: [], batches: [], publications: [], orders: [], clicks: [] });
const pickData = (s: State): DataSet => ({
  designs: s.designs,
  batches: s.batches,
  publications: s.publications,
  orders: s.orders,
  clicks: s.clicks,
});
const seedData = (): DataSet => pickData(buildSeed());

/**
 * Met les données affichées en accord avec le mode choisi : la démo et le mode réel ont chacun leurs
 * données, celles de l'autre mode sont mises de côté (rien n'est perdu en passant de l'un à l'autre).
 * Migre aussi les sauvegardes d'avant la séparation : en mode réel, seuls les designs générés pour de vrai restent.
 */
function alignData(s: State): State {
  const want = s.settings.demoMode ? "demo" : "real";
  if (!s.dataMode) {
    if (want === "demo") return { ...s, dataMode: "demo" };
    const realIds = new Set(s.designs.filter((d) => d.live).map((d) => d.id));
    const realBatches = new Set(s.designs.filter((d) => d.live).map((d) => d.batchId));
    const real: DataSet = {
      designs: s.designs.filter((d) => realIds.has(d.id)),
      batches: s.batches.filter((b) => realBatches.has(b.id)),
      publications: s.publications.filter((p) => realIds.has(p.designId)),
      orders: [],
      clicks: [],
    };
    const demo: DataSet = {
      designs: s.designs.filter((d) => !realIds.has(d.id)),
      batches: s.batches.filter((b) => !realBatches.has(b.id)),
      publications: s.publications.filter((p) => !realIds.has(p.designId)),
      orders: s.orders,
      clicks: s.clicks,
    };
    return { ...s, ...real, dataMode: "real", inactive: demo };
  }
  if (s.dataMode === want) return s;
  const next = s.inactive ?? (want === "demo" ? seedData() : EMPTY_DATA());
  return { ...s, ...next, dataMode: want, inactive: pickData(s) };
}

/**
 * En mode réel, les comptes encore simulés (Etsy, Pinterest…) apparaissent comme non branchés :
 * leurs boutiques, droits et tests fictifs n'ont rien à faire à côté des vraies données.
 */
const SERVER_KEYS: Partial<Record<ServiceId, string>> = {
  recraft: "RECRAFT_API_TOKEN",
  printify: "PRINTIFY_API_TOKEN",
  tendances: "SERPAPI_API_KEY",
  pinterest: "PINTEREST_ACCESS_TOKEN",
};

function realView(a: Account): Account {
  if (a.live) return a;
  return {
    ...a,
    status: "deconnecte",
    unavailable: true,
    accountLabel: undefined,
    secretHint: undefined,
    scopes: [],
    expiresAt: undefined,
    lastCheck: undefined,
    usage: undefined,
    // Services gérés par le serveur : seule la clé manque. Les autres n'existent que dans la démo pour l'instant.
    note: SERVER_KEYS[a.id]
      ? `Clé absente : ajoute ${SERVER_KEYS[a.id]} dans .env.local, puis redémarre l'application.${a.id === "tendances" ? " Compte gratuit sur serpapi.com (250 recherches par mois)." : ""}`
      : "Pas encore branché en mode réel : ce compte n'existe que dans la démo pour l'instant.",
  };
}

const isToday = (iso?: string) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

/** Valide automatiquement les designs `ids` qui remplissent les critères ; note la raison pour les autres. */
function runAutoValidation(s: State, ids: string[]): { state: State; validated: string[] } {
  let next = s;
  const validated: string[] = [];
  let today = s.designs.filter((d) => d.autoValidated && isToday(d.validatedAt)).length;
  for (const id of ids) {
    const d = next.designs.find((x) => x.id === id);
    if (!d || d.status !== "a_valider") continue;
    const issue = autoValidationIssue(d, next.settings, today);
    if (issue) {
      next = { ...next, designs: next.designs.map((x) => (x.id === id ? { ...x, autoNote: issue } : x)) };
    } else {
      next = withValidation(next, id, true);
      validated.push(id);
      today++;
    }
  }
  return { state: next, validated };
}

type Store = State & Actions & TrendsInfo;
const Ctx = createContext<Store | null>(null);

const nowIso = () => new Date().toISOString();
const rand = (min: number, max: number) => min + Math.random() * (max - min);

function nextDesignNumber(designs: Design[]): number {
  return designs.reduce((m, d) => Math.max(m, Number(d.id.slice(4)) || 0), 0) + 1;
}

/**
 * Idée imposée → concept, selon le type de design :
 * - dessin + slogan : « Paresseux en télétravail — Connexion lente, comme moi. »
 * - dessin seul : « Paresseux en télétravail »
 * - slogan typographique : la ligne entière est le slogan.
 */
export function parseIdea(line: string, kind: DesignKind = "combo"): { character: string; slogan: string } {
  const t = line.trim();
  if (kind === "typo") return { character: "", slogan: t };
  const parts = t.split(/\s+[—–|-]\s+/);
  const character = parts[0].trim();
  if (kind === "illustration") return { character, slogan: "" };
  if (parts.length >= 2) return { character, slogan: parts.slice(1).join(" - ").trim() };
  return { character, slogan: "Slogan à écrire" };
}

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

/** Contrôles anti-doublon d'un design face à tout le catalogue (rejetés compris). */
function dedupResult(d: Design, all: Design[]) {
  const others = all.filter((o) => o.id !== d.id);
  const textHit = findConceptDuplicate(d, others);
  const imageHit = d.imageHash ? findImageDuplicate(d.imageHash, others) : null;
  const allowed = !!d.duplicateAllowed;
  const suffix = allowed ? " · autorisé sur demande" : "";
  const notes: Design["qaNotes"] = {};
  if (textHit) notes.doublon_texte = describeHit(textHit) + suffix;
  if (imageHit) notes.doublon_image = describeHit(imageHit) + suffix;
  return { texte: !textHit || allowed, image: !imageHit || allowed, notes };
}

/** Termine une génération fictive : calcule les contrôles automatiques. */
function finalize(d: Design, all: Design[], batch?: Batch): Design {
  const drawing = hasDrawing(d.kind);
  const issue = hasSlogan(d.kind) ? sloganIssue(d.slogan) : null;
  const dd = dedupResult(d, all);
  const real = d.live && drawing;
  // Contrôles d'image seulement s'il y a un dessin ; la typographie est vectorielle et composée par l'application.
  // Image réelle : le SVG est net à toute taille ; le PNG Recraft fait 1024 px et doit être agrandi.
  const resolutionOk = !drawing || (real ? d.format === "vector" : Math.random() > 0.1);
  const coupeOk = real ? true : Math.random() > 0.08;
  const transparenceOk = !drawing || d.format === "vector" || (batch?.removeBackground ?? true);
  const qaNotes: Design["qaNotes"] = {};
  if (issue) qaNotes.orthographe = issue;
  Object.assign(qaNotes, dd.notes);
  if (!resolutionOk) qaNotes.resolution = real ? "PNG de 1024 px : agrandissement nécessaire avant impression" : "3 072 px détectés";
  if (!coupeOk) qaNotes.coupe = "Oreille coupée en haut à droite";
  if (real) {
    qaNotes.coupe = "Pas encore vérifié automatiquement : regarde l'aperçu";
    if (!dd.notes.doublon_image) qaNotes.doublon_image = "Empreinte simulée : calcul réel à brancher";
  }
  if (!transparenceOk) qaNotes.transparence = "Fond blanc détecté (détourage désactivé)";
  return {
    ...d,
    status: "a_valider",
    step: undefined,
    generationNote: undefined,
    qa: {
      ...allChecks(),
      orthographe: !issue,
      doublon_texte: dd.texte,
      doublon_image: dd.image,
      resolution: resolutionOk,
      coupe: coupeOk,
      transparence: transparenceOk,
      protege: false,
      charte: false,
    },
    qaNotes,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const timers = useRef<number[]>([]);
  // Copie de l'état lisible depuis les minuteries (qui gardent sinon une valeur périmée).
  const stateRef = useRef<State | null>(null);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);
  const [serverTrends, setServerTrends] = useState<{ configured: boolean; report: TrendReport | null } | null>(null);
  const [trendsRunning, setTrendsRunning] = useState(false);
  const [trendsError, setTrendsError] = useState<string | null>(null);
  const autoTrendsDone = useRef(false);
  const autoPublishRef = useRef<((ids: string[]) => void) | null>(null);
  // Statut de chaque design au rendu précédent : sert à repérer les générations qui viennent de se terminer.
  const prevStatus = useRef<Map<string, Design["status"]>>(new Map());
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Chargement initial (après montage, pour éviter les écarts d'hydratation).
  useEffect(() => {
    let loaded: State | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) loaded = JSON.parse(raw) as State;
    } catch {
      loaded = null;
    }
    const seeded = loaded ?? buildSeed();
    // Les sauvegardes antérieures à la page Comptes n'ont pas de comptes : on les ajoute.
    const base: State = {
      ...seeded,
      settings: mergeSettings(seeded.settings),
      products: seeded.products ?? DEFAULT_PRODUCTS,
      channelProducts: seeded.channelProducts ?? DEFAULT_CHANNEL_PRODUCTS,
      // Comptes ajoutés depuis la sauvegarde (ex. Google Trends) : ajoutés à la suite.
      accounts: seeded.accounts
        ? [...seeded.accounts, ...buildAccounts().filter((a) => !seeded.accounts.some((x) => x.id === a.id))]
        : buildAccounts(),
      trends: { ...DEFAULT_TRENDS, ...seeded.trends },
      channelConfigs:
        (seeded.channelSetup ?? 0) < CHANNEL_SETUP
          ? applyChannelSetup(mergeChannelConfigs(seeded.channelConfigs))
          : mergeChannelConfigs(seeded.channelConfigs),
      channelSetup: CHANNEL_SETUP,
      textStyles: seeded.textStyles ?? DEFAULT_TEXT_STYLES,
      illustrationStyles: migrateIllustrationStyles(seeded.illustrationStyles),
      typoStyles: seeded.typoStyles ?? DEFAULT_TYPO_STYLES,
    };
    // Ce qui était en cours lors d'un rechargement est terminé immédiatement.
    const designs = base.designs
      .map((d) => (d.icon ? d : { ...d, icon: animalIcon(d.character) }))
      .map((d) =>
      d.status === "generation"
        ? finalize(
            { ...d, imageHash: hasDrawing(d.kind) ? (d.imageHash ?? randomHash()) : undefined },
            base.designs,
            base.batches.find((b) => b.id === d.batchId),
          )
        : d,
    );
    const publications = base.publications.map((p) =>
      p.status === "en_cours" ? { ...p, status: "publie" as const, updatedAt: nowIso() } : p,
    );
    setDedupConfig(base.settings.dedup);
    setState(alignData({ ...base, designs, publications }));
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const dedupSettings = state?.settings.dedup;
  useEffect(() => {
    if (dedupSettings) setDedupConfig(dedupSettings);
  }, [dedupSettings]);

  // Validation automatique : dès qu'une génération se termine, on applique les critères des paramètres.
  useEffect(() => {
    if (!state) return;
    const finished = state.designs
      .filter((d) => d.status === "a_valider" && prevStatus.current.get(d.id) === "generation")
      .map((d) => d.id);
    prevStatus.current = new Map(state.designs.map((d) => [d.id, d.status]));
    if (!finished.length || !state.settings.autoValidation.enabled) return;
    const { state: next, validated } = runAutoValidation(state, finished);
    prevStatus.current = new Map(next.designs.map((d) => [d.id, d.status]));
    // Forme fonctionnelle : ne pas écraser une mise à jour arrivée entre-temps.
    setState((cur) => (cur === state ? next : cur ? runAutoValidation(cur, finished).state : cur));
    if (validated.length) autoPublishRef.current?.(validated);
  }, [state]);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const patchDesign = useCallback((id: string, fn: (d: Design, s: State) => Design) => {
    setState((s) => (s ? { ...s, designs: s.designs.map((d) => (d.id === id ? fn(d, s) : d)) } : s));
  }, []);

  /**
   * Simule la génération selon le type de design :
   * - IA texte (concept / slogan), puis Recraft (image, détourage) s'il y a un dessin,
   * - mise en forme typographique s'il y a un slogan, puis contrôle anti-doublon → à valider.
   * Une image trop proche d'une existante est régénérée automatiquement (dedupConfig.imageMaxRetries fois),
   * sauf si le doublon a été explicitement autorisé.
   */
  const simulateGeneration = useCallback(
    (items: { id: string; kind: DesignKind; live?: boolean }[]) => {
      const finish = (id: string, attempt: number) => {
        const s = stateRef.current;
        const d = s?.designs.find((x) => x.id === id);
        if (!s || !d || d.status !== "generation") return;
        if (!hasDrawing(d.kind)) {
          // Slogan seul : aucun appel Recraft, pas d'empreinte d'image.
          patchDesign(id, (x, st) => finalize(x, st.designs, st.batches.find((b) => b.id === x.batchId)));
          return;
        }
        const others = s.designs.filter((o) => o.id !== id);
        const hash = mockImageHash(others);
        const hit = d.duplicateAllowed ? null : findImageDuplicate(hash, others);
        if (hit && attempt < dedupConfig.imageMaxRetries) {
          patchDesign(id, (x) => ({
            ...x,
            step: "image",
            generationNote: `${describeHit(hit)} : nouvelle tentative ${attempt + 1}/${dedupConfig.imageMaxRetries}`,
          }));
          later(rand(1300, 1800), () => patchDesign(id, (x) => ({ ...x, step: "detourage" })));
          later(rand(2300, 2900), () => finish(id, attempt + 1));
          return;
        }
        patchDesign(id, (x, st) =>
          finalize({ ...x, imageHash: hash }, st.designs, st.batches.find((b) => b.id === x.batchId)),
        );
      };
      /** Appel réel à Recraft (via le serveur), puis finalisation. Aucune régénération automatique payante. */
      const runLive = async (id: string, kind: DesignKind) => {
        const s = stateRef.current;
        const d = s?.designs.find((x) => x.id === id);
        if (!s || !d) return;
        const batch = s.batches.find((b) => b.id === d.batchId);
        const illus = s.illustrationStyles.find((x) => x.id === d.illustrationStyleId);
        patchDesign(id, (x) => ({ ...x, step: "image" }));
        try {
          const res = await fetch("/api/recraft/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              designId: id,
              prompt: buildRecraftPrompt(illus, d.character),
              format: d.format,
              removeBackground: batch?.removeBackground,
              palette: illus?.palette,
              styleId: illus?.recraftStyleId,
            }),
          });
          const j = (await res.json()) as { file?: string; credits?: number; error?: string };
          if (!res.ok || !j.file) throw new Error(j.error ?? `Erreur ${res.status}`);
          if (kind === "combo") {
            patchDesign(id, (x) => ({ ...x, step: "composition" }));
            await new Promise((r) => window.setTimeout(r, 700));
          }
          patchDesign(id, (x, st) =>
            finalize(
              { ...x, imageFile: j.file, creditsUsed: j.credits, imageHash: randomHash() },
              st.designs,
              st.batches.find((b) => b.id === x.batchId),
            ),
          );
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          patchDesign(id, (x, st) => {
            const f = finalize(x, st.designs, st.batches.find((b) => b.id === x.batchId));
            return { ...f, qa: { ...f.qa, fichier: false }, qaNotes: { ...f.qaNotes, fichier: `Génération Recraft échouée : ${msg}` } };
          });
        }
        refreshRef.current?.();
      };

      items.forEach(({ id, kind, live }, i) => {
        const start = i * 700;
        if (live && hasDrawing(kind)) {
          later(start + rand(700, 1000), () => void runLive(id, kind));
          return;
        }
        const steps = stepsFor(kind);
        steps.slice(1).forEach((step, k) =>
          later(start + (k + 1) * 1300 + rand(-200, 200), () => patchDesign(id, (d) => ({ ...d, step }))),
        );
        later(start + steps.length * 1300 + rand(0, 400), () => finish(id, 0));
      });
    },
    [later, patchDesign],
  );

  const setPublication = useCallback((designId: string, channel: ChannelId, patch: Partial<Publication>) => {
    setState((s) => {
      if (!s) return s;
      const exists = s.publications.some((p) => p.designId === designId && p.channel === channel);
      const publications = exists
        ? s.publications.map((p) => (p.designId === designId && p.channel === channel ? { ...p, ...patch } : p))
        : [...s.publications, { designId, channel, status: "a_faire" as const, ...patch }];
      return { ...s, publications };
    });
  }, []);

  const patchAccount = useCallback((id: ServiceId, patch: Partial<Account>) => {
    setState((s) => (s ? { ...s, accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) } : s));
  }, []);

  /** Lit l'état réel de Recraft et Printify (clés côté serveur) et met à jour les comptes. */
  const refreshLiveStatus = useCallback(async () => {
    let st: StatusResponse;
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (!res.ok) return;
      st = (await res.json()) as StatusResponse;
    } catch {
      return;
    }
    const r = st.recraft;
    if (r.configured) {
      patchAccount("recraft", {
        live: true,
        status: r.ok ? "connecte" : "expire",
        accountLabel: r.name,
        secretHint: r.secretHint,
        balance: r.credits,
        usage: undefined,
        lastCheck: st.checkedAt,
        lastCheckOk: r.ok,
        note: !r.ok
          ? `Clé refusée : ${r.error}`
          : r.credits === 0
            ? "Solde API à 0 : recharge tes unités API sur recraft.ai (le solde API est distinct de l'abonnement)."
            : undefined,
      });
    }
    const g = st.serpapi;
    if (g?.configured) {
      const used = g.perMonth !== undefined && g.left !== undefined ? g.perMonth - g.left : undefined;
      patchAccount("tendances", {
        live: true,
        status: g.ok ? "connecte" : "expire",
        secretHint: g.secretHint,
        accountLabel: g.plan ? `Offre : ${g.plan}` : undefined,
        usage: g.perMonth && used !== undefined ? { label: "Recherches ce mois-ci", used, limit: g.perMonth } : undefined,
        lastCheck: st.checkedAt,
        lastCheckOk: g.ok,
        note: g.ok ? undefined : `Clé refusée : ${g.error}`,
      });
    }
    const pin = st.pinterest;
    if (pin?.configured) {
      patchAccount("pinterest", {
        live: true,
        status: pin.ok ? "connecte" : "expire",
        secretHint: pin.secretHint,
        accountLabel: pin.username ? `@${pin.username}` : undefined,
        boards: pin.boards,
        sandbox: pin.sandbox,
        lastCheck: st.checkedAt,
        lastCheckOk: pin.ok,
        note: !pin.ok
          ? `Jeton refusé : ${pin.error}`
          : pin.sandbox
            ? "Environnement de test : les épingles ne sont visibles que par toi. Demande l'accès standard à Pinterest pour publier en public."
            : undefined,
      });
    }
    const p = st.printify;
    if (p.configured) {
      const shops = p.shops ?? [];
      const etsy = shops.find((x) => x.sales_channel === "etsy");
      setState((s) => {
        if (!s) return s;
        return {
          ...s,
          accounts: s.accounts.map((a) => {
            if (a.id !== "printify") return a;
            const selected = shops.some((x) => x.id === a.selectedShopId) ? a.selectedShopId : (etsy ?? shops[0])?.id;
            const shop = shops.find((x) => x.id === selected);
            return {
              ...a,
              live: true,
              status: p.ok ? "connecte" : "expire",
              secretHint: p.secretHint,
              shops,
              selectedShopId: selected,
              expiresAt: p.expiresAt,
              accountLabel: shop ? `Boutique : ${shop.title} (${shop.sales_channel})` : undefined,
              lastCheck: st.checkedAt,
              lastCheckOk: p.ok,
              note: !p.ok
                ? `Clé refusée : ${p.error}`
                : !etsy
                  ? "Aucune boutique Etsy reliée à Printify. Pour vendre sur Etsy, ajoute-la sur printify.com (nom de ta boutique en haut à gauche → Manage my stores → Add a new store → Etsy)."
                  : undefined,
            };
          }),
        };
      });
    }
  }, [patchAccount]);

  useEffect(() => {
    refreshRef.current = refreshLiveStatus;
  }, [refreshLiveStatus]);

  // Au démarrage, une fois l'état chargé : lecture de l'état réel des comptes et du dernier rapport de tendances.
  const loaded = state !== null;
  useEffect(() => {
    if (!loaded) return;
    void refreshLiveStatus();
    fetch("/api/trends", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setServerTrends(j))
      .catch(() => {});
  }, [loaded, refreshLiveStatus]);

  /** Veille réelle : Google Trends via SerpApi, côté serveur. */
  const runTrends = useCallback(async () => {
    const trends = stateRef.current?.trends;
    if (!trends || trendsRunning) return;
    setTrendsRunning(true);
    setTrendsError(null);
    try {
      const res = await fetch("/api/trends", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(trends) });
      const j = (await res.json()) as { report?: TrendReport; error?: string };
      if (j.report && (j.report.series.length || j.report.rising.length)) setServerTrends((cur) => ({ configured: cur?.configured ?? true, report: j.report! }));
      if (!res.ok) setTrendsError(j.error ?? j.report?.errors[0] ?? `Erreur ${res.status}`);
      else if (j.report?.errors.length) setTrendsError(j.report.errors.join(" · "));
    } catch (e) {
      setTrendsError(e instanceof Error ? e.message : String(e));
    } finally {
      setTrendsRunning(false);
      void refreshLiveStatus(); // quota SerpApi à jour
    }
  }, [trendsRunning, refreshLiveStatus]);

  // Veille automatique : une fois par jour, en mode réel, si la clé SerpApi est configurée.
  const demoMode = state?.settings.demoMode ?? true;
  const autoDaily = state?.trends.autoDaily ?? false;
  useEffect(() => {
    if (demoMode || !autoDaily || !serverTrends?.configured || autoTrendsDone.current) return;
    const last = serverTrends.report?.runAt;
    if (last && new Date(last).toDateString() === new Date().toDateString()) return;
    autoTrendsDone.current = true;
    void runTrends();
  }, [demoMode, autoDaily, serverTrends, runTrends]);

  // Mode réel : suit la mise en ligne sur Etsy des produits envoyés par Printify (toutes les 20 s).
  const pendingEtsyKey =
    state && !demoMode
      ? state.publications
          .filter((p) => p.channel === "etsy" && p.status === "en_cours" && p.printifyIds && p.printifyShopId)
          .map((p) => `${p.designId}:${p.updatedAt}`)
          .join("|")
      : "";
  useEffect(() => {
    if (!pendingEtsyKey) return;
    const check = async () => {
      const pending = (stateRef.current?.publications ?? []).filter(
        (p) => p.channel === "etsy" && p.status === "en_cours" && p.printifyIds && p.printifyShopId,
      );
      for (const p of pending) {
        try {
          const ids = Object.values(p.printifyIds!);
          const res = await fetch(`/api/printify/products?shop=${p.printifyShopId}&ids=${ids.join(",")}`);
          const data = (await res.json()) as { products?: ProductState[] };
          if (!res.ok || !data.products?.length) continue;
          const online = data.products.filter((x) => x.externalId);
          if (online.length === data.products.length) {
            const first = online[0];
            const url = first.handle?.startsWith("http") ? first.handle : `https://www.etsy.com/listing/${first.externalId}`;
            setPublication(p.designId, "etsy", {
              status: "publie",
              error: undefined,
              note: `En ligne sur Etsy : ${online.length} fiche${online.length > 1 ? "s" : ""}`,
              url,
              updatedAt: nowIso(),
            });
          } else if (
            data.products.some((x) => !x.externalId && !x.locked && !x.error) &&
            Date.now() - new Date(p.updatedAt ?? 0).getTime() > 10 * 60 * 1000
          ) {
            setPublication(p.designId, "etsy", {
              status: "erreur",
              error: "Etsy n'a pas confirmé la mise en ligne après 10 min : regarde le produit dans Printify (Mes produits)",
              updatedAt: nowIso(),
            });
          }
        } catch {
          // réseau indisponible : nouvel essai au prochain passage
        }
      }
    };
    void check();
    const timer = setInterval(check, 20000);
    return () => clearInterval(timer);
  }, [pendingEtsyKey, setPublication]);

  const demoTrendReport = useMemo(() => (state ? mockReport(state.trends) : null), [state?.trends]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions = useMemo<Actions>(() => {
    /** Publie sur les canaux choisis dans Paramètres, juste après une validation automatique. */
    const autoPublish = (ids: string[]) => {
      const channels = (state?.settings.autoValidation.autoPublish ?? []).filter((c) => state?.channelConfigs[c]?.enabled);
      ids.forEach((id, i) => {
        channels.forEach((c) => {
          if (dependsOnPrintify(c)) {
            // Etsy passe par Printify : on attend que le produit Printify soit créé (jusqu'à 3 min en mode réel).
            const wait = (tries: number) =>
              later(tries === 0 ? i * 400 + 4000 : 5000, () => {
                const pubs = stateRef.current?.publications ?? [];
                const pp = pubs.find((p) => p.designId === id && p.channel === "printify");
                const own = pubs.find((p) => p.designId === id && p.channel === c);
                if (own && ["en_cours", "publie"].includes(own.status)) return; // déjà envoyé avec Printify
                if (pp?.status === "publie") publish(id, c);
                else if (pp?.status === "en_cours" && tries < 36) wait(tries + 1);
              });
            wait(0);
          } else {
            later(i * 400 + 300, () => publish(id, c));
          }
        });
      });
    };
    autoPublishRef.current = autoPublish;

    const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

    /** Boutique Printify choisie dans Comptes, ou un message d'erreur. */
    const printifyShop = () => {
      const acc = stateRef.current?.accounts.find((a) => a.id === "printify");
      if (!acc?.live || acc.status !== "connecte") return { error: "Printify n'est pas connecté : voir Comptes" } as const;
      const shop = acc.shops?.find((x) => x.id === acc.selectedShopId);
      if (!shop) return { error: "Choisis une boutique Printify dans Comptes" } as const;
      return { shop } as const;
    };

    const NOT_ETSY = (title: string) =>
      `La boutique Printify « ${title} » n'est pas reliée à Etsy : sur printify.com, nom de ta boutique en haut à gauche → Manage my stores → Add a new store → Etsy, puis choisis-la dans Comptes`;

    /** Mode réel : fichier d'impression → un produit Printify par support → envoi à Etsy si prévu. */
    const createOnPrintify = async (designId: string) => {
      const s = stateRef.current;
      const fail = (error: string) => setPublication(designId, "printify", { status: "erreur", error, note: undefined, updatedAt: nowIso() });
      const design = s?.designs.find((d) => d.id === designId);
      if (!s || !design) return fail("Design introuvable");
      const sh = printifyShop();
      if (!("shop" in sh)) return fail(sh.error ?? "Boutique Printify introuvable");
      const shop = sh.shop!;

      const supports = printifySupportsFor("printify", s.products, s.channelProducts).filter((p) => p.kinds.includes(design.kind));
      const ready = supports.filter((p) => !productMissing(p).length);
      const incomplete = supports.filter((p) => productMissing(p).length);
      if (!ready.length) {
        return fail(
          supports.length
            ? `Supports à compléter dans Canaux → Printify : ${incomplete.map((p) => `${p.name} (${productMissing(p).join(", ")})`).join(" ; ")}`
            : "Aucun support Printify pour ce type de design : voir Canaux → Printify",
        );
      }

      setPublication(designId, "printify", { status: "en_cours", note: "Préparation du fichier d'impression…", updatedAt: nowIso() });
      let file: { base64: string; warning?: string };
      try {
        const { buildPrintFile } = await import("./printfile");
        const typo = s.typoStyles.find((t) => t.id === design.typoStyleId) ?? s.typoStyles[0];
        const illus = s.illustrationStyles.find((x) => x.id === design.illustrationStyleId);
        file = await buildPrintFile(design, typo, illus);
      } catch (e) {
        return fail(`Fichier d'impression : ${errorText(e)}`);
      }

      const etsyCfg = s.channelConfigs.etsy;
      const etsyOn = !!etsyCfg?.enabled && shop.sales_channel === "etsy";
      const etsySupports = new Set(printifySupportsFor("etsy", s.products, s.channelProducts).map((p) => p.id));
      const opts = s.channelConfigs.printify?.printify ?? { publishToStore: true, hideUntilReady: false };
      const tpl = etsyCfg?.listing ?? DEFAULT_CHANNEL_CONFIGS.etsy.listing!;
      const collection = collectionName(design.collectionId);
      const items = ready.map((p) => {
        const fill = (t: string) => fillTemplate(t, design, { support: p.name, collection });
        return {
          supportId: p.id,
          title: fill(tpl.title).slice(0, 140),
          description: fill(tpl.description),
          // Etsy : 13 mots-clés de 20 caractères au plus.
          tags: tpl.tags.map(fill).map((t) => t.trim()).filter((t) => t && t.length <= 20).slice(0, 13),
          blueprintId: p.blueprintId!,
          providerId: p.providerId!,
          variantIds: p.variantIds,
          price: p.price,
          printArea: p.printArea,
          visible: !opts.hideUntilReady,
          publish: etsySupports.has(p.id),
        };
      });

      setPublication(designId, "printify", { status: "en_cours", note: `Création chez Printify : ${ready.map((p) => p.name).join(", ")}…`, updatedAt: nowIso() });
      try {
        const res = await fetch("/api/printify/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "create", shopId: shop.id, designId, image: file.base64, items, publish: opts.publishToStore && etsyOn }),
        });
        const data = (await res.json()) as { error?: string; results?: CreateResult[] };
        if (!res.ok || !data.results) return fail(data.error ?? `Erreur Printify (${res.status})`);
        const name = (id: string) => ready.find((p) => p.id === id)?.name ?? id;
        const created = data.results.filter((r) => r.productId);
        const errors = data.results.filter((r) => r.error);
        if (!created.length) return fail(errors.map((r) => `${name(r.supportId)} : ${r.error}`).join(" ; "));
        const notes = [
          `${created.length} produit${created.length > 1 ? "s" : ""} créé${created.length > 1 ? "s" : ""} : ${created.map((r) => name(r.supportId)).join(", ")}`,
          incomplete.length ? `non créés (à compléter) : ${incomplete.map((p) => p.name).join(", ")}` : "",
          errors.length ? `erreurs : ${errors.map((r) => `${name(r.supportId)} : ${r.error}`).join(" ; ")}` : "",
          file.warning ?? "",
        ].filter(Boolean);
        setPublication(designId, "printify", {
          status: "publie",
          error: undefined,
          note: notes.join(" · "),
          printifyIds: Object.fromEntries(created.map((r) => [r.supportId, r.productId!])),
          printifyShopId: shop.id,
          updatedAt: nowIso(),
        });
        const sent = created.filter((r) => r.published);
        if (sent.length) {
          setPublication(designId, "etsy", {
            status: "en_cours",
            error: undefined,
            note: `Envoi à Etsy via Printify : ${sent.map((r) => name(r.supportId)).join(", ")}`,
            printifyIds: Object.fromEntries(sent.map((r) => [r.supportId, r.productId!])),
            printifyShopId: shop.id,
            updatedAt: nowIso(),
          });
        }
      } catch (e) {
        fail(errorText(e));
      }
    };

    /** Mode réel : envoie à Etsy les produits déjà créés chez Printify. */
    const sendToEtsy = async (designId: string) => {
      const s = stateRef.current;
      const fail = (error: string) => setPublication(designId, "etsy", { status: "erreur", error, note: undefined, updatedAt: nowIso() });
      if (!s) return;
      const pp = s.publications.find((p) => p.designId === designId && p.channel === "printify");
      if (pp?.status !== "publie" || !pp.printifyIds || !pp.printifyShopId) return fail("Crée d'abord les produits chez Printify");
      const acc = s.accounts.find((a) => a.id === "printify");
      const shop = acc?.shops?.find((x) => x.id === pp.printifyShopId);
      if (!acc?.live || acc.status !== "connecte") return fail("Printify n'est pas connecté : voir Comptes");
      if (!shop) return fail("La boutique Printify de ces produits n'existe plus");
      if (shop.sales_channel !== "etsy") return fail(NOT_ETSY(shop.title));
      const etsySupports = new Set(printifySupportsFor("etsy", s.products, s.channelProducts).map((p) => p.id));
      const ids = Object.entries(pp.printifyIds).filter(([sid]) => etsySupports.has(sid));
      if (!ids.length) return fail("Aucun des produits Printify de ce design n'est coché pour Etsy : voir Canaux → Etsy");
      const name = (sid: string) => s.products.find((p) => p.id === sid)?.name ?? sid;
      try {
        const res = await fetch("/api/printify/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish", shopId: shop.id, productIds: ids.map(([, id]) => id) }),
        });
        const data = (await res.json()) as { error?: string; results?: { productId: string; ok: boolean; error?: string }[] };
        if (!res.ok || !data.results) return fail(data.error ?? `Erreur Printify (${res.status})`);
        const ok = ids.filter(([, id]) => data.results!.some((r) => r.productId === id && r.ok));
        const ko = data.results.filter((r) => !r.ok);
        if (!ok.length) return fail(ko.map((r) => r.error).join(" ; "));
        setPublication(designId, "etsy", {
          status: "en_cours",
          error: undefined,
          note: `Envoi à Etsy via Printify : ${ok.map(([sid]) => name(sid)).join(", ")}${ko.length ? ` · ${ko.length} refusé(s)` : ""}`,
          printifyIds: Object.fromEntries(ok),
          printifyShopId: shop.id,
          updatedAt: nowIso(),
        });
      } catch (e) {
        fail(errorText(e));
      }
    };

    const BRAND_CREME = BRAND.creme;
    /** Fichier de publication selon le canal : impression (PNG transparent) ou visuel sur fond (JPEG). */
    const buildFileFor = async (design: Design, channel: ChannelId) => {
      const s = stateRef.current!;
      const { buildPrintFile, MARKETPLACE_CANVAS, PRINT_SIZE } = await import("./printfile");
      const typo = s.typoStyles.find((t) => t.id === design.typoStyleId) ?? s.typoStyles[0];
      const illus = s.illustrationStyles.find((x) => x.id === design.illustrationStyleId);
      if (channel === "adobestock") return buildPrintFile(design, typo, illus, PRINT_SIZE, undefined, { background: "auto", format: "jpeg" });
      if (channel === "instagram")
        return buildPrintFile(design, typo, illus, PRINT_SIZE, { width: 1080, height: 1350 }, { background: "auto", light: BRAND_CREME, format: "jpeg", centered: true });
      if (channel === "pinterest")
        return buildPrintFile(design, typo, illus, PRINT_SIZE, { width: 1000, height: 1500 }, { background: "auto", light: BRAND_CREME, format: "jpeg", centered: true });
      return buildPrintFile(design, typo, illus, PRINT_SIZE, MARKETPLACE_CANVAS);
    };

    /** Titre, description et mots-clés du canal, remplis pour ce design. */
    const textsFor = (design: Design, channel: ChannelId) => {
      const s = stateRef.current!;
      const info = channelInfo(channel);
      const cfg = s.channelConfigs[channel];
      const support = supportNamesFor(channel, s, design.kind)[0] ?? "T-shirt";
      const fill = (t: string) => fillTemplate(t, design, { support, collection: collectionName(design.collectionId) });
      if (info.kind === "social") {
        const post = cfg.post ?? DEFAULT_CHANNEL_CONFIGS[channel].post!;
        const caption = fill(post.caption);
        return {
          title: fill("{titre}").slice(0, info.limits?.title ?? 100),
          description: `${caption}\n\n${post.hashtags.map((h) => `#${h}`).join(" ")}`.trim(),
          tags: post.hashtags,
        };
      }
      const l = cfg.listing ?? DEFAULT_CHANNEL_CONFIGS[channel].listing!;
      const extra = [l.brand ? `Marque : ${l.brand}` : "", ...(l.bullets ?? []).map((b) => `• ${fill(b)}`)].filter(Boolean).join("\n");
      return {
        title: fill(l.title).slice(0, info.limits?.title ?? 200),
        description: [fill(l.description), extra].filter(Boolean).join("\n\n"),
        tags: l.tags
          .map(fill)
          .map((t) => t.trim())
          .filter((t) => t && (!info.limits?.tagLength || t.length <= info.limits.tagLength))
          .slice(0, info.limits?.tags ?? 50),
        category: cfg.stock?.category,
        aiGenerated: cfg.stock?.aiGenerated,
      };
    };

    /** Mode réel, canal sans API de dépôt : fichier + textes rangés dans data/dossiers, à déposer soi-même. */
    const createDossier = async (designId: string, channel: ChannelId) => {
      const s = stateRef.current;
      const fail = (error: string) => setPublication(designId, channel, { status: "erreur", error, note: undefined, updatedAt: nowIso() });
      const design = s?.designs.find((d) => d.id === designId);
      if (!s || !design) return fail("Design introuvable");
      setPublication(designId, channel, { status: "en_cours", note: "Préparation du fichier…", updatedAt: nowIso() });
      try {
        const meta = textsFor(design, channel);
        let body: Record<string, unknown>;
        let warning: string | undefined;
        if (channel === "adobestock" && design.kind === "illustration" && design.imageFile?.endsWith(".svg")) {
          body = { copyImage: design.imageFile }; // le vectoriel d'origine, accepté tel quel par Adobe Stock
        } else {
          const file = await buildFileFor(design, channel);
          body = { image: file.base64, ext: file.mime === "image/jpeg" ? "jpg" : "png" };
          warning = file.warning;
        }
        const res = await fetch("/api/dossiers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel, designId, meta, ...body }),
        });
        const data = (await res.json()) as { error?: string; dossier?: { file: string } };
        if (!res.ok || !data.dossier) return fail(data.error ?? `Erreur (${res.status})`);
        setPublication(designId, channel, {
          status: "a_deposer",
          error: undefined,
          note: warning,
          dossier: { file: `${channel}/${data.dossier.file}`, title: meta.title, description: meta.description, tags: meta.tags },
          updatedAt: nowIso(),
        });
      } catch (e) {
        fail(`Fichier : ${errorText(e)}`);
      }
    };

    /** Mode réel : épingle Pinterest par l'API (sinon, dossier à déposer). */
    const pinOnPinterest = async (designId: string) => {
      const s = stateRef.current;
      const fail = (error: string) => setPublication(designId, "pinterest", { status: "erreur", error, note: undefined, updatedAt: nowIso() });
      const design = s?.designs.find((d) => d.id === designId);
      if (!s || !design) return fail("Design introuvable");
      const acc = s.accounts.find((a) => a.id === "pinterest");
      if (!acc?.live) return createDossier(designId, "pinterest");
      if (acc.status !== "connecte") return fail("Jeton Pinterest refusé : voir Comptes");
      const post = s.channelConfigs.pinterest?.post;
      const boardId = post?.boardId ?? acc.boards?.find((b) => b.name === post?.board)?.id;
      if (!boardId) return fail("Choisis un tableau Pinterest dans Canaux → Pinterest");
      // L'épingle renvoie vers la fiche Spreadshirt du design si son lien est connu, sinon vers le lien par défaut.
      const link = s.publications.find((p) => p.designId === designId && p.channel === "spreadshirt" && p.url)?.url ?? post?.link;
      setPublication(designId, "pinterest", { status: "en_cours", note: "Préparation de l'épingle…", updatedAt: nowIso() });
      try {
        const file = await buildFileFor(design, "pinterest");
        const t = textsFor(design, "pinterest");
        const res = await fetch("/api/pinterest/pins", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ boardId, title: t.title, description: t.description, link, altText: design.slogan, image: file.base64, mime: file.mime }),
        });
        const data = (await res.json()) as { error?: string; id?: string; url?: string; sandbox?: boolean };
        if (!res.ok || !data.id) return fail(data.error ?? `Erreur Pinterest (${res.status})`);
        setPublication(designId, "pinterest", {
          status: "publie",
          error: undefined,
          url: data.url,
          note: data.sandbox ? "Épingle de test, visible par toi seule" : link ? "Épingle publiée, avec lien" : "Épingle publiée, sans lien",
          updatedAt: nowIso(),
        });
      } catch (e) {
        fail(errorText(e));
      }
    };

    const publish = (designId: string, channel: ChannelId) => {
      setPublication(designId, channel, { status: "en_cours", error: undefined, note: undefined, updatedAt: nowIso() });
      const account = state?.accounts.find((a) => a.id === channel);
      const demo = state?.settings.demoMode ?? true;
      // Supports envoyés sur ce canal, compatibles avec le type du design.
      const kind = state?.designs.find((d) => d.id === designId)?.kind;
      const supports = state ? supportNamesFor(channel, state, kind) : [];
      const manual = channelInfo(channel).publishMode === "manuel";
      later(rand(1200, 2200), () => {
        if (channel !== "tiktok" && !supports.length) {
          setPublication(designId, channel, {
            status: "erreur",
            error: "Aucun support choisi pour ce canal et ce type de design : voir Canaux → Supports",
            updatedAt: nowIso(),
          });
          return;
        }
        if (!demo && channel === "printify") {
          void createOnPrintify(designId);
          return;
        }
        if (!demo && channel === "etsy") {
          void sendToEtsy(designId);
          return;
        }
        if (!demo && channel === "pinterest") {
          void pinOnPinterest(designId);
          return;
        }
        if (!demo && manual) {
          void createDossier(designId, channel);
          return;
        }
        if (!demo) {
          setPublication(designId, channel, {
            status: "erreur",
            error:
              channel === "printify"
                ? "Publication Printify impossible"
                : manual
                  ? "Envoi manuel : le dossier prêt à téléverser (fichier, titre, mots-clés) n'est pas encore généré"
                  : "Publication réelle pas encore branchée pour ce canal",
            updatedAt: nowIso(),
          });
          return;
        }
        if (account && (account.status === "expire" || account.status === "deconnecte")) {
          setPublication(designId, channel, {
            status: "erreur",
            error: `Compte ${account.name} ${account.status === "expire" ? "expiré" : "non connecté"} : voir Comptes`,
            updatedAt: nowIso(),
          });
          return;
        }
        const failed = Math.random() < 0.12;
        const errors: Record<ChannelId, string> = {
          printify: "Fournisseur indisponible pour ce support",
          etsy: "Délai de l'API Etsy dépassé",
          pinterest: "Image refusée : ratio 2:3 attendu",
          instagram: "Jeton d'accès expiré",
          tiktok: "Quota de publication atteint",
          amazon: "Fichier refusé : 4500 × 5400 px attendus",
          spreadshirt: "Design en cours de vérification par Spreadshirt",
          redbubble: "Mots-clés refusés : trop génériques",
          adobestock: "Image refusée : qualité insuffisante",
        };
        setPublication(
          designId,
          channel,
          failed
            ? { status: "erreur", error: errors[channel], updatedAt: nowIso() }
            : {
                status: "publie",
                updatedAt: nowIso(),
                note:
                  channel === "tiktok"
                    ? "Visibilité privée (app non auditée)"
                    : `${manual ? "Dossier envoyé · " : ""}${supports.join(", ")}`,
              },
        );
      });
    };

    return {
      launchBatch: (o) => {
        const batchId = `LOT-${Date.now().toString(36).toUpperCase()}`;
        if (!state) return batchId;
        // Contrôle anti-doublon AVANT l'appel Recraft : chaque concept est comparé à tout le
        // catalogue (rejetés compris) et aux concepts déjà retenus pour ce lot.
        const existing = state.designs.map((d) => ({ id: d.id, character: d.character, slogan: d.slogan }));
        const forced = new Set((o.forcedIdeas ?? []).map((l) => l.trim()));
        const chosen: (Concept & { forced?: boolean })[] = [];
        const skipped: { label: string; reason: string }[] = [];
        const against = () => [...existing, ...chosen.map((c) => ({ ...c, id: "ce lot" }))];

        for (const line of o.ideas.map((l) => l.trim()).filter(Boolean)) {
          if (chosen.length >= o.count) break;
          const c = parseIdea(line, o.kind);
          const hit = findConceptDuplicate(c, against());
          if (hit && !forced.has(line)) {
            skipped.push({ label: line, reason: describeHit(hit) });
            continue;
          }
          chosen.push({ ...c, forced: !!hit });
        }
        // Démo : réserve de concepts à la place des réponses de l'IA texte.
        const characters = [
          ...CONCEPT_POOL.filter((c) => c.collectionId === o.collectionId),
          ...CONCEPT_POOL.filter((c) => c.collectionId !== o.collectionId),
        ];
        const slogans = [
          ...(DEMO_SLOGANS[o.textStyleId ?? ""] ?? []),
          ...Object.entries(DEMO_SLOGANS)
            .filter(([k]) => k !== o.textStyleId)
            .flatMap(([, v]) => v),
        ];
        const pool: Concept[] =
          o.kind === "typo"
            ? slogans.map((slogan) => ({ character: "", slogan }))
            : o.kind === "illustration"
              ? characters.map((c) => ({ character: c.character, slogan: "" }))
              : characters;
        for (const c of pool) {
          if (chosen.length >= o.count) break;
          if (!findConceptDuplicate(c, against())) chosen.push(c);
        }
        if (chosen.length < o.count) {
          const missing = o.count - chosen.length;
          skipped.push({
            label: `${missing} design${missing > 1 ? "s" : ""}`,
            reason: "Réserve d'idées épuisée : impossible de proposer un concept inédit",
          });
        }

        let n = nextDesignNumber(state.designs);
        const illus = state.illustrationStyles.find((x) => x.id === o.illustrationStyleId);
        const palette = illus?.palette.length ? illus.palette : ACCENTS;
        const created: Design[] = chosen.map((c) => {
          const num = n++;
          return {
            id: `MIS-${String(num).padStart(3, "0")}`,
            collectionId: o.collectionId,
            batchId,
            kind: o.kind,
            textStyleId: hasSlogan(o.kind) ? o.textStyleId : undefined,
            illustrationStyleId: hasDrawing(o.kind) ? o.illustrationStyleId : undefined,
            typoStyleId: hasSlogan(o.kind) ? o.typoStyleId : undefined,
            character: c.character,
            slogan: c.slogan,
            icon: o.kind === "typo" ? "font" : animalIcon(c.character),
            accent: palette[num % palette.length],
            status: "generation",
            step: "concept",
            version: 1,
            format: o.format,
            createdAt: nowIso(),
            qa: allChecks(false),
            qaNotes: {},
            duplicateAllowed: c.forced || undefined,
            live: (o.live && hasDrawing(o.kind)) || undefined,
          };
        });
        const batch: Batch = { id: batchId, createdAt: nowIso(), ...o, skipped };
        setState((s) => (s ? { ...s, designs: [...s.designs, ...created], batches: [...s.batches, batch] } : s));
        simulateGeneration(created.map((d) => ({ id: d.id, kind: d.kind, live: d.live })));
        return batchId;
      },

      updateSlogan: (id, slogan) =>
        patchDesign(id, (d, s) => {
          const next = { ...d, slogan };
          const issue = sloganIssue(slogan);
          const dd = dedupResult(next, s.designs);
          const qaNotes = { ...d.qaNotes };
          delete qaNotes.orthographe;
          delete qaNotes.doublon_texte;
          if (issue) qaNotes.orthographe = issue;
          if (dd.notes.doublon_texte) qaNotes.doublon_texte = dd.notes.doublon_texte;
          return { ...next, qa: { ...d.qa, orthographe: !issue, doublon_texte: dd.texte }, qaNotes };
        }),

      allowDuplicate: (id) =>
        patchDesign(id, (d, s) => {
          const next = { ...d, duplicateAllowed: true };
          const dd = dedupResult(next, s.designs);
          const qaNotes = { ...d.qaNotes, ...dd.notes };
          return { ...next, qa: { ...d.qa, doublon_texte: dd.texte, doublon_image: dd.image }, qaNotes };
        }),

      toggleManualCheck: (id, check) => patchDesign(id, (d) => ({ ...d, qa: { ...d.qa, [check]: !d.qa[check] } })),

      validate: (id) => setState((s) => (s ? withValidation(s, id) : s)),

      reject: (id, reason) => patchDesign(id, (d) => ({ ...d, status: "rejete", rejectReason: reason || undefined })),

      restore: (id) => patchDesign(id, (d) => ({ ...d, status: "a_valider", rejectReason: undefined })),

      regenerate: (id) => {
        const existing = state?.designs.find((d) => d.id === id);
        const kind = existing?.kind ?? "combo";
        patchDesign(id, (d) => ({
          ...d,
          status: "generation",
          step: "concept",
          version: d.version + 1,
          rejectReason: undefined,
          generationNote: undefined,
          imageFile: undefined,
        }));
        simulateGeneration([{ id, kind, live: existing?.live }]);
      },

      publish,

      publishAll: (channel) => {
        if (!state) return;
        const ready = state.publications.filter((p) => {
          if (p.channel !== channel || !["a_faire", "erreur"].includes(p.status)) return false;
          if (!dependsOnPrintify(channel)) return true;
          return state.publications.some(
            (q) => q.designId === p.designId && q.channel === "printify" && q.status === "publie",
          );
        });
        ready.forEach((p, i) => later(i * 250, () => publish(p.designId, channel)));
      },

      plan: (designId, channel) => setPublication(designId, channel, { status: "a_faire", updatedAt: nowIso() }),

      markPublished: (designId, channel, url) =>
        setPublication(designId, channel, {
          status: "publie",
          error: undefined,
          url: url?.trim() || undefined,
          note: "Déposé à la main",
          updatedAt: nowIso(),
        }),

      testAccount: (id) => {
        const a = state?.accounts.find((x) => x.id === id);
        if (a?.live) {
          patchAccount(id, { lastCheck: undefined });
          void refreshLiveStatus();
          return;
        }
        patchAccount(id, { lastCheck: undefined });
        later(rand(700, 1300), () =>
          patchAccount(id, { lastCheck: nowIso(), lastCheckOk: a?.status === "connecte" || a?.status === "limite" }),
        );
      },

      connectAccount: (id, secret) => {
        const a = state?.accounts.find((x) => x.id === id);
        const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
        const hint = secret ? `${secret.slice(0, 3)}••••••••${secret.slice(-4)}` : a?.secretHint;
        patchAccount(id, {
          status: id === "tiktok" ? "limite" : "connecte",
          secretHint: a?.authType === "api_key" ? hint : undefined,
          expiresAt: a?.authType === "oauth" ? inDays(60) : id === "printify" ? inDays(365) : undefined,
          lastCheck: nowIso(),
          lastCheckOk: true,
          note: id === "tiktok" ? a?.note : id === "printify" ? a?.note : undefined,
        });
      },

      selectPrintifyShop: (shopId) =>
        setState((s) => {
          if (!s) return s;
          return {
            ...s,
            accounts: s.accounts.map((a) => {
              if (a.id !== "printify") return a;
              const shop = a.shops?.find((x) => x.id === shopId);
              return { ...a, selectedShopId: shopId, accountLabel: shop ? `Boutique : ${shop.title} (${shop.sales_channel})` : a.accountLabel };
            }),
          };
        }),

      refreshLiveStatus,

      disconnectAccount: (id) =>
        patchAccount(id, { status: "deconnecte", secretHint: undefined, expiresAt: undefined, lastCheckOk: undefined }),

      saveTextStyle: (st) => setState((s) => (s ? { ...s, textStyles: upsert(s.textStyles, st) } : s)),
      deleteTextStyle: (id) =>
        setState((s) => (s && s.textStyles.length > 1 ? { ...s, textStyles: s.textStyles.filter((x) => x.id !== id) } : s)),
      saveIllustrationStyle: (st) =>
        setState((s) => (s ? { ...s, illustrationStyles: upsert(s.illustrationStyles, st) } : s)),
      deleteIllustrationStyle: (id) =>
        setState((s) =>
          s && s.illustrationStyles.length > 1
            ? { ...s, illustrationStyles: s.illustrationStyles.filter((x) => x.id !== id) }
            : s,
        ),
      saveTypoStyle: (st) => setState((s) => (s ? { ...s, typoStyles: upsert(s.typoStyles, st) } : s)),
      deleteTypoStyle: (id) =>
        setState((s) => (s && s.typoStyles.length > 1 ? { ...s, typoStyles: s.typoStyles.filter((x) => x.id !== id) } : s)),

      resetDemo: () => {
        // Remet les données de la démo à leur état d'origine, sans toucher aux données réelles.
        setState((s) => {
          if (!s) return s;
          if (s.dataMode === "real") return { ...s, inactive: seedData() };
          timers.current.forEach((t) => window.clearTimeout(t));
          timers.current = [];
          return { ...s, ...seedData() };
        });
      },

      updateSettings: (patch) =>
        setState((s) => {
          if (!s) return s;
          const switching = patch.demoMode !== undefined && patch.demoMode !== s.settings.demoMode;
          // Pas de changement de mode pendant une génération : elle écrirait dans les mauvaises données.
          if (switching && s.designs.some((d) => d.status === "generation")) return s;
          return alignData({ ...s, settings: { ...s.settings, ...patch } });
        }),

      resetSettings: () => setState((s) => (s ? alignData({ ...s, settings: DEFAULT_SETTINGS }) : s)),

      applyAutoValidation: () => {
        if (!state) return 0;
        const pending = state.designs.filter((d) => d.status === "a_valider").map((d) => d.id);
        const { state: next, validated } = runAutoValidation(state, pending);
        setState(next);
        autoPublish(validated);
        return validated.length;
      },

      deleteRejected: () =>
        setState((s) => {
          if (!s) return s;
          const gone = new Set(s.designs.filter((d) => d.status === "rejete").map((d) => d.id));
          return {
            ...s,
            designs: s.designs.filter((d) => !gone.has(d.id)),
            publications: s.publications.filter((p) => !gone.has(p.designId)),
          };
        }),

      startFresh: () => {
        timers.current.forEach((t) => window.clearTimeout(t));
        timers.current = [];
        setState((s) => (s ? { ...s, designs: [], batches: [], publications: [], orders: [], clicks: [] } : s));
      },

      saveProduct: (p) => setState((s) => (s ? { ...s, products: upsert(s.products, p) } : s)),

      deleteProduct: (id) =>
        setState((s) => {
          if (!s) return s;
          const channelProducts = Object.fromEntries(
            Object.entries(s.channelProducts).map(([c, ids]) => [c, (ids ?? []).filter((x) => x !== id)]),
          );
          return { ...s, products: s.products.filter((p) => p.id !== id), channelProducts };
        }),

      toggleChannelProduct: (channel, productId) =>
        setState((s) => {
          if (!s) return s;
          const cur = s.channelProducts[channel] ?? [];
          const on = cur.includes(productId);
          const next = { ...s.channelProducts, [channel]: on ? cur.filter((x) => x !== productId) : [...cur, productId] };
          // Retiré de Printify : il n'est plus fabriqué, donc plus vendu ni promu ailleurs.
          if (channel === "printify" && on) {
            for (const c of Object.keys(next) as ChannelId[]) next[c] = (next[c] ?? []).filter((x) => x !== productId);
          }
          return { ...s, channelProducts: next };
        }),

      updateChannelConfig: (id, patch) =>
        setState((s) => (s ? { ...s, channelConfigs: { ...s.channelConfigs, [id]: { ...s.channelConfigs[id], ...patch } } } : s)),

      updateTrends: (patch) => setState((s) => (s ? { ...s, trends: { ...s.trends, ...patch } } : s)),

      runTrends,

      restoreDefaultProducts: () =>
        setState((s) => (s ? { ...s, products: DEFAULT_PRODUCTS, channelProducts: DEFAULT_CHANNEL_PRODUCTS } : s)),

      restoreDefaultStyles: () =>
        setState((s) =>
          s
            ? { ...s, textStyles: DEFAULT_TEXT_STYLES, illustrationStyles: DEFAULT_ILLUSTRATION_STYLES, typoStyles: DEFAULT_TYPO_STYLES }
            : s,
        ),

      importState: (data) => {
        const d = data as Partial<State> | null;
        const lists = ["designs", "batches", "publications", "orders", "clicks", "accounts", "textStyles", "illustrationStyles", "typoStyles"] as const;
        if (!d || typeof d !== "object" || !lists.every((k) => Array.isArray(d[k]))) {
          return "Fichier non reconnu : ce n'est pas une sauvegarde de Mauvaise Idée Studio.";
        }
        timers.current.forEach((t) => window.clearTimeout(t));
        timers.current = [];
        const imported = d as State;
        const settings = mergeSettings(imported.settings);
        setDedupConfig(settings.dedup);
        setState(
          alignData({
            ...imported,
            settings,
            products: imported.products ?? DEFAULT_PRODUCTS,
            trends: { ...DEFAULT_TRENDS, ...imported.trends },
            channelConfigs: mergeChannelConfigs(imported.channelConfigs),
            channelProducts: imported.channelProducts ?? DEFAULT_CHANNEL_PRODUCTS,
          }),
        );
        void refreshLiveStatus();
        return null;
      },
    };
  }, [later, patchAccount, patchDesign, refreshLiveStatus, runTrends, setPublication, simulateGeneration, state]);

  if (!state) {
    return <div className="grid min-h-screen place-items-center font-display text-xl">Chargement…</div>;
  }

  // Comptes des canaux désactivés masqués ; en mode réel, les comptes simulés apparaissent non branchés.
  const visible = state.accounts.filter(
    (a) => !RETIRED_CHANNELS.includes(a.id as ChannelId) && (!(a.id in state.channelConfigs) || state.channelConfigs[a.id as ChannelId].enabled),
  );
  const accounts = state.settings.demoMode ? visible : visible.map(realView);
  const trendsInfo: TrendsInfo = {
    trendReport: state.settings.demoMode ? demoTrendReport : (serverTrends?.report ?? null),
    trendsRunning,
    trendsError: state.settings.demoMode ? null : trendsError,
  };
  return <Ctx.Provider value={{ ...state, accounts, ...actions, ...trendsInfo }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore doit être utilisé dans <StoreProvider>");
  return s;
}
