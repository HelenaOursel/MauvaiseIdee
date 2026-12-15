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

export const isQaComplete = (d: Design) => Object.values(d.qa).every(Boolean);

export function failedChecks(d: Design): CheckId[] {
  return (Object.keys(d.qa) as CheckId[]).filter((k) => !d.qa[k]);
}
