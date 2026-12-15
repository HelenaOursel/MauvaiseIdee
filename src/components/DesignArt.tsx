"use client";

import { BRAND } from "@/lib/data";
import { ICONS, type IconName } from "@/lib/icons";
import { useStore } from "@/lib/store";
import { stepsFor } from "@/lib/styles";
import type { Design, DesignKind, IllustrationStyle, TypoStyle } from "@/lib/types";
import { ArcAround, TypoGraphic, previewBackground } from "./TypoArt";

const STEP_LABEL = {
  concept: "IA texte : concept et slogan…",
  image: "Génération Recraft…",
  detourage: "Détourage…",
  composition: "Mise en forme typographique…",
} as const;

const STROKE = { fin: 2.5, moyen: 4, epais: 5.5 } as const;

/** Personnage : le vrai fichier Recraft s'il existe, sinon un rond coloré + icône. */
function Character({
  icon,
  fill,
  style,
  cx,
  cy,
  r,
  dark,
  imageSrc,
}: {
  icon: IconName;
  fill: string;
  style?: IllustrationStyle;
  cx: number;
  cy: number;
  r: number;
  dark: boolean;
  imageSrc?: string;
}) {
  if (imageSrc) {
    const size = r * 2.3;
    return <image href={imageSrc} x={cx - size / 2} y={cy - size / 2} width={size} height={size} preserveAspectRatio="xMidYMid meet" />;
  }
  const [w, h, , , path] = (ICONS[icon] ?? ICONS.paw).icon;
  const scale = (r * 1.06) / Math.max(w, h);
  const d = Array.isArray(path) ? path.join(" ") : path;
  const line = dark ? BRAND.creme : BRAND.charbon;
  const iconFill = fill.toLowerCase() === BRAND.charbon.toLowerCase() ? BRAND.creme : BRAND.charbon;
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke={line} strokeWidth={STROKE[style?.stroke ?? "epais"]} />
      <g transform={`translate(${cx - (w * scale) / 2} ${cy - (h * scale) / 2}) scale(${scale})`}>
        <path d={d} fill={iconFill} />
      </g>
    </>
  );
}

/** Dessin + slogan, selon le placement défini par le style typographique. */
function Combo({
  icon,
  accent,
  typo,
  illus,
  text,
  dark,
  imageSrc,
}: {
  icon: IconName;
  accent: string;
  typo: TypoStyle;
  illus?: IllustrationStyle;
  text: string;
  dark: boolean;
  imageSrc?: string;
}) {
  const layout = typo.layout === "badge" || typo.layout === "arc" ? "ligne" : typo.layout;
  const char = (cy: number, r: number) => (
    <Character icon={icon} fill={accent} style={illus} cx={100} cy={cy} r={r} dark={dark} imageSrc={imageSrc} />
  );
  if (typo.comboPlacement === "autour") {
    return (
      <>
        {char(100, 46)}
        <ArcAround style={typo} text={text} cx={100} cy={100} r={60} />
      </>
    );
  }
  if (typo.comboPlacement === "dessus") {
    return (
      <>
        <TypoGraphic style={typo} text={text} box={{ x: 12, y: 8, w: 176, h: 68 }} layout={layout} />
        {char(136, 46)}
      </>
    );
  }
  return (
    <>
      {char(66, 46)}
      <TypoGraphic style={typo} text={text} box={{ x: 12, y: 124, w: 176, h: 68 }} layout={layout} />
    </>
  );
}

/**
 * Composition pure (sans magasin de données) : sert à l'aperçu des designs et à l'éditeur de styles.
 */
export function Composition({
  kind,
  icon,
  accent,
  text,
  typo,
  illus,
  imageSrc,
  className = "",
}: {
  kind: DesignKind;
  icon: IconName;
  accent: string;
  text: string;
  typo?: TypoStyle;
  illus?: IllustrationStyle;
  /** Fichier Recraft réel, servi par /api/images. */
  imageSrc?: string;
  className?: string;
}) {
  const bg = kind === "illustration" ? { className: "damier", dark: false } : previewBackground(typo);
  return (
    <div className={`${bg.className} relative aspect-square ${className}`}>
      <svg viewBox="0 0 200 200" className="block size-full" role="img" aria-label={text || "Illustration"}>
        {kind === "illustration" && <Character icon={icon} fill={accent} style={illus} cx={100} cy={98} r={64} dark={false} imageSrc={imageSrc} />}
        {kind === "typo" && typo && <TypoGraphic style={typo} text={text} box={{ x: 14, y: 14, w: 172, h: 172 }} />}
        {kind === "combo" && typo && <Combo icon={icon} accent={accent} typo={typo} illus={illus} text={text} dark={bg.dark} imageSrc={imageSrc} />}
      </svg>
    </div>
  );
}

/**
 * Aperçu d'un design selon son type : dessin seul, slogan typographique, ou les deux.
 * C'est exactement ce visuel, fusionné en un seul fichier, qui part chez Printify.
 * `slogan` permet un aperçu en direct pendant la saisie.
 */
export function DesignArt({ design, slogan, className = "" }: { design: Design; slogan?: string; className?: string }) {
  const { illustrationStyles, typoStyles } = useStore();
  const typo = typoStyles.find((t) => t.id === design.typoStyleId) ?? typoStyles[0];
  const illus = illustrationStyles.find((s) => s.id === design.illustrationStyleId);
  const text = slogan ?? design.slogan;

  if (design.status === "generation") {
    const steps = stepsFor(design.kind);
    const current = Math.max(0, steps.indexOf(design.step ?? "concept"));
    return (
      <div className={`damier relative grid aspect-square place-items-center ${className}`}>
        <div className="flex flex-col items-center gap-3 px-4 text-center">
          <div className="pulse-doux size-20 rounded-full border-4 border-dashed border-charbon/40" />
          <p className="text-sm font-semibold">{STEP_LABEL[design.step ?? "concept"]}</p>
          {design.generationNote && (
            <p className="max-w-56 rounded-md bg-jaune/70 px-2 py-0.5 text-[11px] font-semibold leading-snug">
              {design.generationNote}
            </p>
          )}
          <div className="flex gap-1.5" aria-label={`Étape ${current + 1} sur ${steps.length}`}>
            {steps.map((s, i) => (
              <span key={s} className={`h-1.5 w-7 rounded-full ${i <= current ? "bg-charbon" : "bg-charbon/15"}`} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <Composition
        kind={design.kind}
        icon={design.icon}
        accent={design.accent}
        text={text}
        typo={typo}
        illus={illus}
        imageSrc={design.imageFile ? `/api/images/${design.imageFile}` : undefined}
      />
      {design.live && (
        <span className="absolute bottom-2 left-2 rounded-md border-2 border-charbon bg-sauge px-1.5 text-[11px] font-bold">
          Recraft{design.creditsUsed ? ` · ${design.creditsUsed} u.` : ""}
        </span>
      )}
      {design.version > 1 && (
        <span className="absolute right-2 top-2 rounded-md border-2 border-charbon bg-white px-1.5 text-[11px] font-bold">
          v{design.version}
        </span>
      )}
    </div>
  );
}
