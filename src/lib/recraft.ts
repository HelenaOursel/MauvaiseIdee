// Modèles Recraft utilisés (tarifs : https://www.recraft.ai/docs/api-reference/pricing, 1 000 unités = 1 $).
// Partagé entre le serveur (appels) et l'interface (affichage du modèle et du coût).

import type { ImageFormat } from "./types";

export const RECRAFT_MODEL_INFO: Record<ImageFormat, { id: string; label: string; units: number; output: string }> = {
  vector: { id: "recraftv4_1_vector", label: "Recraft V4.1 Vector", units: 80, output: "SVG, net à toute taille" },
  raster: { id: "recraftv4_1", label: "Recraft V4.1", units: 35, output: "PNG 1024 px" },
};

export const RECRAFT_REMOVE_BACKGROUND_UNITS = 10;

/** Coût d'un dessin, en unités. Le SVG n'a pas besoin de détourage. */
export const drawingUnits = (format: ImageFormat, removeBackground: boolean) =>
  RECRAFT_MODEL_INFO[format].units + (format === "raster" && removeBackground ? RECRAFT_REMOVE_BACKGROUND_UNITS : 0);
