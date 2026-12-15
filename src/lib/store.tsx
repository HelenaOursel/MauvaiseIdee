"use client";

// Magasin de démonstration : tout est simulé côté navigateur et conservé dans le localStorage.
// Les actions ont la même forme que les futurs appels d'API (Recraft, Printify, Etsy…),
// pour pouvoir remplacer la simulation sans toucher aux pages.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ACCENTS, CONCEPT_POOL } from "./data";
import { animalIcon } from "./icons";
import {
  IMAGE_MAX_RETRIES,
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
  hasDrawing,
  hasSlogan,
  stepsFor,
} from "./styles";
import { allChecks, buildAccounts, buildSeed } from "./seed";
import type {
  Account,
  Batch,
  ChannelId,
  Design,
  DesignKind,
  IllustrationStyle,
  ImageFormat,
  Publication,
  ServiceId,
  State,
  TextStyle,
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
  testAccount: (id: ServiceId) => void;
  connectAccount: (id: ServiceId, secret?: string) => void;
  disconnectAccount: (id: ServiceId) => void;
  saveTextStyle: (s: TextStyle) => void;
  deleteTextStyle: (id: string) => void;
  saveIllustrationStyle: (s: IllustrationStyle) => void;
  deleteIllustrationStyle: (id: string) => void;
  saveTypoStyle: (s: TypoStyle) => void;
  deleteTypoStyle: (id: string) => void;
  resetDemo: () => void;
}

type Store = State & Actions;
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
  // Contrôles d'image seulement s'il y a un dessin ; la typographie est vectorielle et composée par l'application.
  const resolutionOk = !drawing || Math.random() > 0.1;
  const coupeOk = Math.random() > 0.08;
  const transparenceOk = !drawing || d.format === "vector" || (batch?.removeBackground ?? true);
  const qaNotes: Design["qaNotes"] = {};
  if (issue) qaNotes.orthographe = issue;
  Object.assign(qaNotes, dd.notes);
  if (!resolutionOk) qaNotes.resolution = "3 072 px détectés";
  if (!coupeOk) qaNotes.coupe = "Oreille coupée en haut à droite";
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
      accounts: seeded.accounts ?? buildAccounts(),
      textStyles: seeded.textStyles ?? DEFAULT_TEXT_STYLES,
      illustrationStyles: seeded.illustrationStyles ?? DEFAULT_ILLUSTRATION_STYLES,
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
    setState({ ...base, designs, publications });
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
   * Une image trop proche d'une existante est régénérée automatiquement (IMAGE_MAX_RETRIES fois),
   * sauf si le doublon a été explicitement autorisé.
   */
  const simulateGeneration = useCallback(
    (items: { id: string; kind: DesignKind }[]) => {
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
        if (hit && attempt < IMAGE_MAX_RETRIES) {
          patchDesign(id, (x) => ({
            ...x,
            step: "image",
            generationNote: `${describeHit(hit)} : nouvelle tentative ${attempt + 1}/${IMAGE_MAX_RETRIES}`,
          }));
          later(rand(1300, 1800), () => patchDesign(id, (x) => ({ ...x, step: "detourage" })));
          later(rand(2300, 2900), () => finish(id, attempt + 1));
          return;
        }
        patchDesign(id, (x, st) =>
          finalize({ ...x, imageHash: hash }, st.designs, st.batches.find((b) => b.id === x.batchId)),
        );
      };
      items.forEach(({ id, kind }, i) => {
        const start = i * 700;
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

  const actions = useMemo<Actions>(() => {
    const publish = (designId: string, channel: ChannelId) => {
      setPublication(designId, channel, { status: "en_cours", error: undefined, note: undefined, updatedAt: nowIso() });
      const account = state?.accounts.find((a) => a.id === channel);
      later(rand(1200, 2200), () => {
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
        };
        setPublication(
          designId,
          channel,
          failed
            ? { status: "erreur", error: errors[channel], updatedAt: nowIso() }
            : {
                status: "publie",
                updatedAt: nowIso(),
                note: channel === "tiktok" ? "Visibilité privée (app non auditée)" : undefined,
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
          };
        });
        const batch: Batch = { id: batchId, createdAt: nowIso(), ...o, skipped };
        setState((s) => (s ? { ...s, designs: [...s.designs, ...created], batches: [...s.batches, batch] } : s));
        simulateGeneration(created.map((d) => ({ id: d.id, kind: d.kind })));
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

      validate: (id) => {
        patchDesign(id, (d) => ({ ...d, status: "valide" }));
        (["printify", "etsy", "pinterest", "instagram"] as ChannelId[]).forEach((c) =>
          setPublication(id, c, { status: "a_faire", updatedAt: nowIso() }),
        );
        setPublication(id, "tiktok", { status: "non_prevu" });
      },

      reject: (id, reason) => patchDesign(id, (d) => ({ ...d, status: "rejete", rejectReason: reason || undefined })),

      restore: (id) => patchDesign(id, (d) => ({ ...d, status: "a_valider", rejectReason: undefined })),

      regenerate: (id) => {
        const kind = state?.designs.find((d) => d.id === id)?.kind ?? "combo";
        patchDesign(id, (d) => ({
          ...d,
          status: "generation",
          step: "concept",
          version: d.version + 1,
          rejectReason: undefined,
          generationNote: undefined,
        }));
        simulateGeneration([{ id, kind }]);
      },

      publish,

      publishAll: (channel) => {
        if (!state) return;
        const ready = state.publications.filter((p) => {
          if (p.channel !== channel || !["a_faire", "erreur"].includes(p.status)) return false;
          if (channel !== "etsy") return true;
          return state.publications.some(
            (q) => q.designId === p.designId && q.channel === "printify" && q.status === "publie",
          );
        });
        ready.forEach((p, i) => later(i * 250, () => publish(p.designId, channel)));
      },

      plan: (designId, channel) => setPublication(designId, channel, { status: "a_faire", updatedAt: nowIso() }),

      testAccount: (id) => {
        const a = state?.accounts.find((x) => x.id === id);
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
        timers.current.forEach((t) => window.clearTimeout(t));
        timers.current = [];
        localStorage.removeItem(STORAGE_KEY);
        setState(buildSeed());
      },
    };
  }, [later, patchAccount, patchDesign, setPublication, simulateGeneration, state]);

  if (!state) {
    return <div className="grid min-h-screen place-items-center font-display text-xl">Chargement…</div>;
  }

  return <Ctx.Provider value={{ ...state, ...actions }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore doit être utilisé dans <StoreProvider>");
  return s;
}
