"use client";

// Composition typographique du slogan en SVG, avec de vraies polices.
// C'est l'application qui compose le texte (et non l'IA image) : aucune faute possible,
// et le même SVG sert de fichier d'impression vectoriel.

import { useId } from "react";
import { BRAND } from "@/lib/data";
import { ICONS } from "@/lib/icons";
import { FONTS, splitSlogan } from "@/lib/styles";
import type { TypoFont, TypoLayout, TypoStyle } from "@/lib/types";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function wrap(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur + " " + w).length > maxChars) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Taille de police qui fait tenir la ligne la plus longue dans la largeur donnée. */
function fit(lines: string[], font: TypoFont, maxW: number, maxFs: number, upper: boolean): number {
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const perChar = FONTS[font].width * (upper ? 1.18 : 1);
  return Math.min(maxFs, maxW / (longest * perChar));
}

function Star({ cx, cy, size, fill }: { cx: number; cy: number; size: number; fill: string }) {
  const [w, h, , , path] = ICONS.star.icon;
  const s = size / Math.max(w, h);
  return (
    <g transform={`translate(${cx - (w * s) / 2} ${cy - (h * s) / 2}) scale(${s})`}>
      <path d={Array.isArray(path) ? path.join(" ") : path} fill={fill} />
    </g>
  );
}

export function TypoGraphic({
  style,
  text,
  box,
  layout: layoutOverride,
}: {
  style: TypoStyle;
  text: string;
  box: Box;
  layout?: TypoLayout;
}) {
  const arcId = useId();
  const layout = layoutOverride ?? style.layout;
  const font = FONTS[style.font].css;
  const font2 = FONTS[style.secondaryFont].css;
  const up = (t: string) => (style.uppercase ? t.toUpperCase() : t);
  const cx = box.x + box.w / 2;
  const light = style.background === "clair";
  // Un accent clair (jaune, crème) sur fond clair reçoit un fin contour pour rester lisible.
  const lightAccent = [BRAND.jaune, BRAND.creme].some((c) => c.toLowerCase() === style.accent.toLowerCase());
  const accentStroke = light && lightAccent ? { stroke: style.ink, strokeWidth: 0.8, paintOrder: "stroke" as const } : {};
  const content = text.trim() || "Ton slogan ici.";

  if (layout === "hierarchie") {
    const { lead, highlight, tagline } = splitSlogan(content);
    const leadLines = lead ? wrap(up(lead), 14) : [];
    const tagLines = tagline ? wrap(tagline, 24) : [];
    const leadFs = fit(leadLines, style.font, box.w, box.h * 0.2, style.uppercase);
    const hiFs = fit([up(highlight)], style.font, box.w, box.h * 0.32, style.uppercase);
    const tagFs = fit(tagLines, style.secondaryFont, box.w * 0.92, box.h * 0.13, false);
    const blocks: { text: string; fs: number; family: string; fill: string; accent?: boolean }[] = [
      ...leadLines.map((t) => ({ text: t, fs: leadFs, family: font, fill: style.ink })),
      { text: up(highlight), fs: hiFs, family: font, fill: style.accent, accent: true },
      ...tagLines.map((t) => ({ text: t, fs: tagFs, family: font2, fill: style.ink })),
    ];
    const total = blocks.reduce((s, b) => s + b.fs * 1.02, 0);
    let y = box.y + (box.h - total) / 2;
    return (
      <g>
        {blocks.map((b, i) => {
          y += b.fs * 1.02;
          return (
            <text
              key={i}
              x={cx}
              y={y - b.fs * 0.18}
              textAnchor="middle"
              fontSize={b.fs}
              fill={b.fill}
              style={{ fontFamily: b.family }}
              {...(b.accent ? accentStroke : {})}
            >
              {b.text}
            </text>
          );
        })}
      </g>
    );
  }

  if (layout === "badge") {
    const r = Math.min(box.w, box.h) / 2 - 3;
    const cy = box.y + box.h / 2;
    const lines = wrap(up(content), 12);
    const fs = fit(lines, style.font, r * 1.45, (r * 1.2) / lines.length, style.uppercase);
    const start = cy - ((lines.length - 1) * fs * 1.05) / 2 + fs * 0.35;
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={style.ink} strokeWidth={3.5} />
        <circle cx={cx} cy={cy} r={r - 6} fill="none" stroke={style.accent} strokeWidth={2} strokeDasharray="4 3" />
        {style.ornament === "etoiles" && (
          <>
            <Star cx={cx - r + 16} cy={cy} size={10} fill={style.accent} />
            <Star cx={cx + r - 16} cy={cy} size={10} fill={style.accent} />
          </>
        )}
        {lines.map((l, i) => (
          <text
            key={i}
            x={cx}
            y={start + i * fs * 1.05}
            textAnchor="middle"
            fontSize={fs}
            fill={style.ink}
            style={{ fontFamily: font }}
          >
            {l}
          </text>
        ))}
      </g>
    );
  }

  if (layout === "arc") {
    const words = up(content).split(/\s+/);
    let first = "";
    while (words.length && (first + " " + words[0]).trim().length <= 16) first = `${first} ${words.shift()}`.trim();
    if (!first) first = words.shift() ?? "";
    const rest = wrap(words.join(" "), 16);
    const r = box.w * 0.42;
    const arcY = box.y + box.h * (rest.length ? 0.55 : 0.75);
    const arcFs = Math.min(box.h * 0.2, (Math.PI * r * 0.9) / (Math.max(1, first.length) * FONTS[style.font].width * 1.18));
    const restFs = fit(rest, style.font, box.w * 0.85, box.h * 0.17, style.uppercase);
    return (
      <g>
        <defs>
          <path id={arcId} d={`M ${cx - r} ${arcY} A ${r} ${r} 0 0 1 ${cx + r} ${arcY}`} />
        </defs>
        <text fontSize={arcFs} fill={style.ink} style={{ fontFamily: font }}>
          <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
            {first}
          </textPath>
        </text>
        {rest.map((l, i) => (
          <text
            key={i}
            x={cx}
            y={arcY + restFs * (i + 1) * 1.05}
            textAnchor="middle"
            fontSize={restFs}
            fill={i === 0 ? style.accent : style.ink}
            style={{ fontFamily: font }}
            {...(i === 0 ? accentStroke : {})}
          >
            {l}
          </text>
        ))}
      </g>
    );
  }

  // « empile » et « ligne »
  const stacked = layout === "empile";
  const lines = wrap(up(content), stacked ? 11 : 17);
  const fs = fit(lines, style.font, box.w * (stacked ? 1 : 0.88), (box.h * (stacked ? 0.95 : 0.7)) / lines.length, style.uppercase);
  const lh = fs * (stacked ? 0.98 : 1.12);
  const top = box.y + (box.h - lh * lines.length) / 2;
  const lastY = top + lh * lines.length - fs * 0.2;
  return (
    <g>
      {style.ornament === "guillemets" && (
        <>
          <text x={box.x + 4} y={top + fs * 0.7} fontSize={fs * 1.3} fill={style.accent} style={{ fontFamily: FONTS.fraunces.css }}>
            «
          </text>
          <text
            x={box.x + box.w - 4}
            y={lastY + fs * 0.45}
            textAnchor="end"
            fontSize={fs * 1.3}
            fill={style.accent}
            style={{ fontFamily: FONTS.fraunces.css }}
          >
            »
          </text>
        </>
      )}
      {lines.map((l, i) => {
        const accent = stacked && i % 2 === 1;
        return (
          <text
            key={i}
            x={cx}
            y={top + lh * (i + 1) - fs * 0.2}
            textAnchor="middle"
            fontSize={fs}
            fill={accent ? style.accent : style.ink}
            style={{ fontFamily: font }}
            {...(accent ? accentStroke : {})}
          >
            {l}
          </text>
        );
      })}
      {style.ornament === "soulignement" && (
        <path
          d={`M ${cx - box.w * 0.32} ${lastY + fs * 0.32} q ${box.w * 0.16} ${-fs * 0.22} ${box.w * 0.32} 0 t ${box.w * 0.32} 0`}
          fill="none"
          stroke={style.accent}
          strokeWidth={Math.max(2.5, fs * 0.09)}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/**
 * Slogan en arc autour d'un dessin : première moitié au-dessus, seconde en dessous
 * (coupure à la fin de la première phrase, sinon au milieu des mots).
 */
export function ArcAround({ style, text, cx, cy, r }: { style: TypoStyle; text: string; cx: number; cy: number; r: number }) {
  const topId = useId();
  const bottomId = useId();
  const content = text.trim() || "Ton slogan ici.";
  const up = (t: string) => (style.uppercase ? t.toUpperCase() : t);
  const sentences = content.split(/(?<=[.!?…])\s+/);
  let top: string;
  let bottom: string;
  if (sentences.length >= 2) {
    top = sentences[0];
    bottom = sentences.slice(1).join(" ");
  } else {
    const words = content.split(/\s+/);
    const half = Math.ceil(words.length / 2);
    top = words.slice(0, half).join(" ");
    bottom = words.slice(half).join(" ");
  }
  // Les grands titres en arc se passent de point final.
  top = up(top.replace(/\.$/, ""));
  bottom = up(bottom.replace(/\.$/, ""));
  const perChar = FONTS[style.font].width * (style.uppercase ? 1.18 : 1);
  const arcLen = Math.PI * r * 0.8;
  const fsTop = Math.min(20, arcLen / (Math.max(1, top.length) * perChar));
  const fsBottom = Math.min(20, arcLen / (Math.max(1, bottom.length) * perChar));
  const rb = r + fsBottom * 0.75; // l'arc du bas porte le haut des lettres vers le centre
  const font = FONTS[style.font].css;
  return (
    <g>
      <defs>
        <path id={topId} d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} />
        <path id={bottomId} d={`M ${cx - rb} ${cy} A ${rb} ${rb} 0 0 0 ${cx + rb} ${cy}`} />
      </defs>
      <text fontSize={fsTop} fill={style.ink} style={{ fontFamily: font }}>
        <textPath href={`#${topId}`} startOffset="50%" textAnchor="middle">
          {top}
        </textPath>
      </text>
      {bottom && (
        <text fontSize={fsBottom} fill={style.ink} style={{ fontFamily: font }}>
          <textPath href={`#${bottomId}`} startOffset="50%" textAnchor="middle">
            {bottom}
          </textPath>
        </text>
      )}
    </g>
  );
}

/** Fond d'aperçu : damier (transparent) pour un support clair, charbon pour un support foncé. */
export function previewBackground(style?: Pick<TypoStyle, "background">): { className: string; dark: boolean } {
  const dark = style?.background === "fonce";
  return { className: dark ? "bg-charbon" : "damier", dark };
}

/** Aperçu autonome d'un style typographique (page Styles, Atelier). */
export function TypoPreview({ style, text, className = "" }: { style: TypoStyle; text: string; className?: string }) {
  const bg = previewBackground(style);
  return (
    <div className={`${bg.className} aspect-square ${className}`}>
      <svg viewBox="0 0 200 200" className="block size-full" role="img" aria-label={`Aperçu : ${text}`}>
        <TypoGraphic style={style} text={text} box={{ x: 14, y: 14, w: 172, h: 172 }} />
      </svg>
    </div>
  );
}

export const TEXT_ON_DARK = BRAND.creme;
