// Paramètres de l'application : valeurs par défaut, fusion avec une sauvegarde, critères de validation automatique.

import { CHECKS } from "./data";
import { checksFor, hasDrawing } from "./styles";
import type { Design, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  demoMode: true,
  autoValidation: {
    enabled: false,
    kinds: ["combo", "illustration", "typo"],
    excludeAllowedDuplicates: true,
    vectorOnly: false,
    maxPerDay: 10,
    autoPublish: [],
  },
  dedup: { textThreshold: 0.85, imageMaxDistance: 10, imageMaxRetries: 2 },
  defaults: { kind: "combo", collectionId: "animaux", count: 5, format: "vector", removeBackground: true },
  recraftMaxUnitsPerBatch: 1000,
};

/** Complète une sauvegarde (éventuellement ancienne ou partielle) avec les valeurs par défaut. */
export function mergeSettings(saved?: Partial<Settings>): Settings {
  const s = saved ?? {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    autoValidation: { ...DEFAULT_SETTINGS.autoValidation, ...s.autoValidation },
    dedup: { ...DEFAULT_SETTINGS.dedup, ...s.dedup },
    defaults: { ...DEFAULT_SETTINGS.defaults, ...s.defaults },
  };
}

/** Contrôles faits par une personne : la validation automatique les considère comme faits. */
export const MANUAL_CHECKS = ["protege", "charte"] as const;

/**
 * Raison pour laquelle un design ne peut pas être validé automatiquement, ou null s'il remplit tous les critères.
 * `validatedToday` : nombre de designs déjà validés automatiquement aujourd'hui.
 */
export function autoValidationIssue(d: Design, s: Settings, validatedToday: number): string | null {
  const a = s.autoValidation;
  if (!a.enabled) return "Validation automatique désactivée";
  if (!a.kinds.includes(d.kind)) return "Type de design exclu de la validation automatique";
  if (a.excludeAllowedDuplicates && d.duplicateAllowed) return "Doublon autorisé : à valider à la main";
  if (a.vectorOnly && hasDrawing(d.kind) && d.format !== "vector") return "Fichier non vectoriel : à valider à la main";
  if (a.maxPerDay > 0 && validatedToday >= a.maxPerDay) return `Limite de ${a.maxPerDay} validations automatiques par jour atteinte`;
  const failed = checksFor(d.kind).filter((c) => !(MANUAL_CHECKS as readonly string[]).includes(c) && !d.qa[c]);
  if (failed.length) return `Contrôle en échec : ${failed.map((c) => CHECKS.find((x) => x.id === c)?.label ?? c).join(", ")}`;
  return null;
}
