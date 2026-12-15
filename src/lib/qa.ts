import { checksFor } from "./styles";
import type { CheckId, Design } from "./types";

/** Contrôle orthotypographique simple du slogan (règles françaises de base). */
export function sloganIssue(slogan: string): string | null {
  const t = slogan.trim();
  if (!t) return "Slogan vide";
  if (/à écrire|a ecrire/i.test(t)) return "Slogan à rédiger";
  if (/\s{2,}/.test(t)) return "Espace en double";
  if (/[^\s  ][:;!?]/.test(t)) return "Espace manquante avant : ; ! ?";
  if (!/[.!?…]$/.test(t)) return "Ponctuation finale manquante";
  return null;
}

/** Seuls les contrôles pertinents pour le type de design comptent. */
export const isQaComplete = (d: Design) => checksFor(d.kind).every((c) => d.qa[c]);

export function failedChecks(d: Design): CheckId[] {
  return checksFor(d.kind).filter((c) => !d.qa[c]);
}
