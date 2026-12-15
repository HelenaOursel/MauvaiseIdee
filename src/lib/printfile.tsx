"use client";

// Fichier d'impression : le visuel affiché dans l'app (dessin, slogan ou les deux), fusionné en un seul PNG
// transparent, en haute définition. Fabriqué dans le navigateur, qui a déjà les polices et le fichier Recraft.
//
// Étapes : rendu SVG de la composition → polices et image intégrées (data: URL, sinon le navigateur les ignore
// dans une image SVG) → dessin sur un canvas à la taille voulue → PNG en base64.

import { renderToStaticMarkup } from "react-dom/server";
import { Composition } from "@/components/DesignArt";
import { previewBackground } from "@/components/TypoArt";
import { BRAND } from "./data";
import type { Design, IllustrationStyle, TypoStyle } from "./types";

export const PRINT_SIZE = 4000;

/** Format t-shirt des marketplaces (Spreadshirt, Redbubble, Amazon Merch) : 4500 × 5400 px. */
export const MARKETPLACE_CANVAS = { width: 4500, height: 5400 };

export interface PrintFile {
  base64: string;
  size: number;
  width: number;
  height: number;
  /** Avertissement si un dessin PNG a été agrandi (le SVG reste net à toute taille). */
  warning?: string;
}

async function toDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fichier introuvable : ${url}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Remplace var(--font-x) par le vrai nom de police, et renvoie les familles utilisées. */
function resolveFonts(svg: string): { svg: string; families: Set<string> } {
  const families = new Set<string>();
  const root = getComputedStyle(document.documentElement);
  const out = svg.replace(/var\((--font-[a-z0-9-]+)\)/gi, (_, name: string) => {
    const value = root.getPropertyValue(name).trim();
    value
      .split(",")
      .map((f) => f.trim().replace(/^['"]|['"]$/g, ""))
      .forEach((f) => f && families.add(f));
    // Le style est dans un attribut entre guillemets doubles : on garde des apostrophes.
    return value.replace(/"/g, "'") || "sans-serif";
  });
  return { svg: out, families };
}

/** Règles @font-face des familles utilisées, avec les fichiers de police intégrés. */
async function fontFaces(families: Set<string>): Promise<string> {
  // Les adresses des polices sont relatives à leur feuille de style.
  const rules: { rule: CSSFontFaceRule; base: string }[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      continue; // feuille d'un autre domaine
    }
    for (const r of Array.from(list)) {
      if (r instanceof CSSFontFaceRule) {
        const fam = r.style.getPropertyValue("font-family").trim().replace(/^['"]|['"]$/g, "");
        if (families.has(fam)) rules.push({ rule: r, base: sheet.href ?? location.href });
      }
    }
  }
  const css: string[] = [];
  for (const { rule, base } of rules) {
    let text = rule.cssText;
    const urls = [...text.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]);
    for (const u of urls) {
      if (u.startsWith("data:")) continue;
      const data = await toDataUrl(new URL(u, base).href);
      text = text.split(u).join(data);
    }
    css.push(text);
  }
  return css.join("\n");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Le visuel n'a pas pu être converti en image"));
    img.src = src;
  });
}

export async function buildPrintFile(
  design: Design,
  typo: TypoStyle | undefined,
  illus: IllustrationStyle | undefined,
  size = PRINT_SIZE,
  /** Toile rectangulaire : le visuel carré y est posé en haut, centré, avec une petite marge. */
  canvasSize?: { width: number; height: number },
  /**
   * Fond et format. Sans fond : PNG transparent (impression). « auto » : fond clair, ou foncé si le style
   * typographique est prévu pour un fond foncé (JPEG pour les banques d'images et les réseaux sociaux).
   */
  output: { background?: string | "auto"; light?: string; format?: "png" | "jpeg"; centered?: boolean } = {},
): Promise<PrintFile & { mime: string; background?: string }> {
  if (canvasSize) size = Math.round(Math.min(canvasSize.width, canvasSize.height) * 0.94);
  const imageSrc = design.imageFile ? `/api/images/${design.imageFile}` : undefined;
  const html = renderToStaticMarkup(
    <Composition kind={design.kind} icon={design.icon} accent={design.accent} text={design.slogan} typo={typo} illus={illus} imageSrc={imageSrc} />,
  );
  const match = html.match(/<svg[\s\S]*<\/svg>/);
  if (!match) throw new Error("Visuel introuvable");
  let svg = match[0];

  // Dessin Recraft intégré au fichier.
  if (imageSrc) {
    const data = await toDataUrl(imageSrc);
    svg = svg.split(`href="${imageSrc}"`).join(`href="${data}"`);
  }

  const resolved = resolveFonts(svg);
  svg = resolved.svg;
  const css = await fontFaces(resolved.families);
  if (typeof document !== "undefined" && "fonts" in document) await document.fonts.ready;

  svg = svg
    .replace(/<svg([^>]*?)\sclass="[^"]*"/, "<svg$1")
    .replace(
      "<svg",
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}"`,
    )
    .replace(/(<svg[^>]*>)/, `$1<defs><style>${css.replace(/<\/style/gi, "")}</style></defs>`);

  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = await loadImage(url);
    // Laisse au navigateur le temps d'appliquer les polices intégrées.
    await new Promise((r) => setTimeout(r, 150));
    const width = canvasSize?.width ?? size;
    const height = canvasSize?.height ?? size;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponible");
    const background =
      output.background === "auto"
        ? design.kind !== "illustration" && previewBackground(typo).dark
          ? BRAND.charbon
          : (output.light ?? "#ffffff")
        : output.background;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    const x = (width - size) / 2;
    const y = height > width && !output.centered ? Math.round(height * 0.03) : (height - size) / 2;
    ctx.drawImage(img, x, y, size, size);
    const mime = output.format === "jpeg" ? "image/jpeg" : "image/png";
    const base64 = canvas.toDataURL(mime, 0.92).split(",")[1];
    const raster = design.imageFile && !design.imageFile.endsWith(".svg");
    return {
      base64,
      size,
      width,
      height,
      mime,
      background,
      warning: raster ? "Dessin PNG agrandi pour l'impression : il peut manquer de netteté (le SVG reste net)." : undefined,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
