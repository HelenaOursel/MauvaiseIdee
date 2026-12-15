// Bibliothèque de styles : valeurs par défaut, polices, construction des prompts.

import { BRAND } from "./data";
import type {
  CheckId,
  Design,
  DesignKind,
  GenerationStep,
  IllustrationStyle,
  TextStyle,
  TypoFont,
  TypoLayout,
  TypoOrnament,
  TypoStyle,
  ComboPlacement,
} from "./types";

// ---------- Types de design ----------

export const DESIGN_KINDS: { id: DesignKind; label: string; description: string }[] = [
  { id: "combo", label: "Dessin + slogan", description: "Un personnage illustré et son slogan mis en forme" },
  { id: "illustration", label: "Dessin seul", description: "Uniquement l'illustration, sans texte" },
  { id: "typo", label: "Slogan typographique", description: "Uniquement le slogan, habillé typographiquement" },
];

export const kindLabel = (k: DesignKind) => DESIGN_KINDS.find((d) => d.id === k)?.label ?? k;
export const hasDrawing = (k: DesignKind) => k !== "typo";
export const hasSlogan = (k: DesignKind) => k !== "illustration";

/** Étapes de génération selon le type de design. */
export function stepsFor(kind: DesignKind): GenerationStep[] {
  if (kind === "typo") return ["concept", "composition"];
  if (kind === "illustration") return ["concept", "image", "detourage"];
  return ["concept", "image", "detourage", "composition"];
}

/** Contrôles qualité pertinents selon le type de design. */
export function checksFor(kind: DesignKind): CheckId[] {
  const all: CheckId[] = [
    "fichier",
    "resolution",
    "transparence",
    "coupe",
    "orthographe",
    "doublon_texte",
    "doublon_image",
    "protege",
    "charte",
  ];
  if (kind === "illustration") return all.filter((c) => c !== "orthographe");
  // La typographie est vectorielle et composée par l'application : ni résolution ni empreinte d'image.
  if (kind === "typo") return all.filter((c) => c !== "resolution" && c !== "doublon_image");
  return all;
}

/** Titre affiché d'un design : le personnage, ou le slogan pour un design typographique. */
export function designTitle(d: Pick<Design, "character" | "slogan">): string {
  return d.character || `« ${d.slogan} »`;
}

// ---------- Polices ----------

export const FONTS: Record<TypoFont, { label: string; css: string; width: number }> = {
  anton: { label: "Anton (condensée grasse)", css: "var(--font-anton)", width: 0.44 },
  shrikhand: { label: "Shrikhand (rétro ronde)", css: "var(--font-shrikhand)", width: 0.66 },
  caveat: { label: "Caveat Brush (manuscrite)", css: "var(--font-caveat)", width: 0.46 },
  fraunces: { label: "Fraunces (serif éditoriale)", css: "var(--font-fraunces)", width: 0.56 },
  bricolage: { label: "Bricolage Grotesque (marque)", css: "var(--font-bricolage)", width: 0.56 },
};

export const LAYOUTS: Record<TypoLayout, string> = {
  hierarchie: "Hiérarchie (accroche, mot fort, chute)",
  empile: "Lignes empilées",
  badge: "Badge rond",
  ligne: "Ligne centrée",
  arc: "Arc de cercle",
};

export const COMBO_PLACEMENTS: Record<ComboPlacement, string> = {
  dessous: "Sous le dessin",
  dessus: "Au-dessus du dessin",
  autour: "Autour, en arc (dessus et dessous)",
};

export const ORNAMENTS: Record<TypoOrnament, string> = {
  aucun: "Aucun",
  etoiles: "Étoiles",
  soulignement: "Soulignement",
  guillemets: "Guillemets",
};

// ---------- Valeurs par défaut ----------

export const DEFAULT_TEXT_STYLES: TextStyle[] = [
  {
    id: "autoderision",
    name: "Autodérision",
    description: "Le personnage avoue une faiblesse avec aplomb.",
    tone: "Pince-sans-rire",
    instructions:
      "Phrase à la première personne. Le personnage reconnaît un défaut ou un échec, mais avec assurance. Chute en deuxième partie de phrase. Pas de vulgarité.",
    maxWords: 8,
    examples: ["Je gère. Enfin presque.", "J'abandonne avec élégance."],
  },
  {
    id: "jeu-de-mots",
    name: "Expression détournée",
    description: "Une expression française connue, légèrement tordue.",
    tone: "Malicieux",
    instructions:
      "Part d'une expression ou d'un proverbe français connu et détourne un mot pour créer la surprise. L'expression d'origine doit rester reconnaissable.",
    maxWords: 10,
    examples: ["Ça ne casse pas trois pattes à un canard.", "Niveau énergie : marécage."],
  },
  {
    id: "bureau",
    name: "Vie de bureau",
    description: "Réunions, mails et motivation en berne.",
    tone: "Ironie douce",
    instructions:
      "Situation reconnaissable de la vie professionnelle (réunions, mails, visio, lundi matin). Ironie douce, jamais méprisante envers un métier.",
    maxWords: 9,
    examples: ["Encore une réunion ?", "Cadre supérieur du trottoir."],
  },
  {
    id: "court-absurde",
    name: "Court et absurde",
    description: "Deux à quatre mots, lisibles de loin sur un T-shirt.",
    tone: "Absurde",
    instructions:
      "Deux à quatre mots maximum. Percutant, absurde, compréhensible sans contexte. Doit tenir sur deux lignes en gros caractères.",
    maxWords: 4,
    examples: ["Rien ne presse.", "Mode avion activé."],
  },
  {
    id: "deux-temps",
    name: "Accroche + chute",
    description: "Une affirmation courte, puis une chute qui la retourne. Idéal pour la hiérarchie typographique.",
    tone: "Mauvaise foi assumée",
    instructions:
      "Deux phrases. La première, courte (3 à 5 mots), finit sur un mot fort qui sera mis en valeur. La seconde est la chute qui retourne la situation avec mauvaise foi. Renvoie aussi le découpage : accroche, mot fort, chute.",
    maxWords: 12,
    examples: ["Ce n'est pas ma faute. C'est mon horoscope.", "Calme et serein. En apparence."],
  },
];

export const DEFAULT_ILLUSTRATION_STYLES: IllustrationStyle[] = [
  {
    id: "mis-trait-epais",
    name: "Trait épais MIS",
    description: "Le style maison : contours noirs épais, couleurs plates.",
    recraftBase: "custom",
    recraftStyleId: "à créer chez Recraft depuis la planche d'intention",
    prompt:
      "personnage cartoon, contours noirs épais, couleurs plates limitées, expression exagérée, silhouette lisible, sans décor, fond transparent",
    palette: [BRAND.jaune, BRAND.corail, BRAND.sauge],
    stroke: "epais",
    format: "vector",
  },
  {
    id: "retro-70",
    name: "Rétro années 70",
    description: "Formes arrondies, couleurs chaudes un peu passées.",
    recraftBase: "digital_illustration",
    prompt: "illustration rétro années 70, formes arrondies, couleurs chaudes passées, léger grain, sans décor",
    palette: [BRAND.corail, BRAND.jaune],
    stroke: "moyen",
    format: "raster", // le grain et les couleurs passées se rendent mieux en PNG
  },
  {
    id: "ligne-mini",
    name: "Ligne minimaliste",
    description: "Une seule ligne continue, monochrome.",
    recraftBase: "vector_illustration",
    prompt: "dessin au trait continu, une seule ligne, monochrome, beaucoup d'espace, sans remplissage",
    palette: [BRAND.creme],
    stroke: "fin",
    format: "vector",
  },
  {
    id: "aquarelle",
    name: "Aquarelle douce",
    description: "Lavis d'aquarelle, bords irréguliers, textures de papier. Rendu artistique en PNG.",
    recraftBase: "digital_illustration",
    prompt: "illustration à l'aquarelle, lavis transparents, bords irréguliers, texture de papier légère, couleurs douces, sans décor, fond blanc uni",
    palette: [BRAND.sauge, BRAND.corail, BRAND.jaune],
    stroke: "fin",
    format: "raster",
  },
];

export const DEFAULT_TYPO_STYLES: TypoStyle[] = [
  {
    id: "arc-autour",
    name: "Arc autour du personnage",
    description: "Début du slogan en arc au-dessus du dessin, fin en arc en dessous. Pour T-shirt clair.",
    font: "bricolage",
    secondaryFont: "bricolage",
    layout: "arc",
    uppercase: true,
    ink: BRAND.charbon,
    accent: BRAND.corail,
    background: "clair",
    comboPlacement: "autour",
    ornament: "aucun",
  },
  {
    id: "hierarchie-contraste",
    name: "Hiérarchie contrastée",
    description: "Accroche en capitales, mot fort en couleur, chute manuscrite. Pour T-shirt foncé.",
    font: "anton",
    secondaryFont: "caveat",
    layout: "hierarchie",
    uppercase: true,
    ink: BRAND.creme,
    accent: BRAND.jaune,
    background: "fonce",
    comboPlacement: "dessous",
    ornament: "aucun",
  },
  {
    id: "bloc-gras",
    name: "Bloc gras empilé",
    description: "Grosses capitales condensées, une ligne sur deux en couleur.",
    font: "anton",
    secondaryFont: "caveat",
    layout: "empile",
    background: "clair",
    comboPlacement: "dessous",
    uppercase: true,
    ink: BRAND.charbon,
    accent: BRAND.corail,
    ornament: "aucun",
  },
  {
    id: "badge-retro",
    name: "Badge rétro",
    description: "Slogan dans un écusson rond, étoiles de chaque côté.",
    font: "shrikhand",
    secondaryFont: "caveat",
    layout: "badge",
    background: "clair",
    comboPlacement: "autour",
    uppercase: false,
    ink: BRAND.charbon,
    accent: BRAND.jaune,
    ornament: "etoiles",
  },
  {
    id: "manuscrit",
    name: "Lettrage manuscrit",
    description: "Écriture au pinceau, soulignée d'un trait.",
    font: "caveat",
    secondaryFont: "caveat",
    layout: "ligne",
    background: "clair",
    comboPlacement: "dessous",
    uppercase: false,
    ink: BRAND.charbon,
    accent: BRAND.sauge,
    ornament: "soulignement",
  },
  {
    id: "editorial",
    name: "Éditorial chic",
    description: "Serif élégante entre grands guillemets.",
    font: "fraunces",
    secondaryFont: "caveat",
    layout: "ligne",
    background: "clair",
    comboPlacement: "dessus",
    uppercase: false,
    ink: BRAND.charbon,
    accent: BRAND.corail,
    ornament: "guillemets",
  },
  {
    id: "arc-marque",
    name: "Arc de cercle",
    description: "Le début du slogan en arc, la fin à plat.",
    font: "bricolage",
    secondaryFont: "caveat",
    layout: "arc",
    background: "clair",
    comboPlacement: "autour",
    uppercase: true,
    ink: BRAND.charbon,
    accent: BRAND.jaune,
    ornament: "aucun",
  },
];

// ---------- Découpage du slogan pour la mise en page « hiérarchie » ----------

/**
 * « Ce n'est pas ma faute. C'est mon horoscope. » →
 * accroche « Ce n'est pas ma », mot fort « faute », chute « C'est mon horoscope. »
 * En version réelle, l'IA texte renvoie directement ces trois rôles.
 */
export function splitSlogan(slogan: string): { lead: string; highlight: string; tagline: string } {
  const t = slogan.trim();
  const sentences = t.split(/(?<=[.!?…])\s+/);
  const main = sentences[0] ?? "";
  const tagline = sentences.slice(1).join(" ");
  // Le point final disparaît des grands titres ; « ? » et « ! » restent.
  const mainClean = main.replace(/\.$/, "");
  const words = mainClean.split(/\s+/);
  if (words.length === 1) return { lead: "", highlight: words[0], tagline };
  return { lead: words.slice(0, -1).join(" "), highlight: words.at(-1) ?? "", tagline };
}

// ---------- Simulation de l'IA texte (démo) ----------

/** Réserve de slogans par type de texte : remplace les réponses de l'IA texte en démo. */
export const DEMO_SLOGANS: Record<string, string[]> = {
  autoderision: [
    "Motivé à mi-temps.",
    "Expert en rien, mais avec conviction.",
    "Mon talent : reporter à demain.",
    "Je suis une déception très fiable.",
  ],
  "jeu-de-mots": [
    "Qui dort dîne. Je dors donc.",
    "Avoir du pain sur la planche à roulettes.",
    "Les doigts dans le nez, mais pas les miens.",
    "Il ne faut pas pousser mémé dans le canapé.",
  ],
  bureau: [
    "Ce mail aurait pu être une sieste.",
    "Réunion à 9 h, cerveau à 11 h.",
    "Je réponds plus tard. Beaucoup plus tard.",
    "En télétravail depuis mon lit.",
  ],
  "court-absurde": ["Café d'abord.", "Sieste en cours.", "Lundi, non merci.", "Pas aujourd'hui."],
  "deux-temps": [
    "Ce n'est pas ma faute. C'est mon horoscope.",
    "Je ne suis pas en retard. Le temps est en avance.",
    "Calme et serein. En apparence.",
    "Pas paresseux. En économie d'énergie.",
  ],
};

// ---------- Prompts ----------

export function buildTextPrompt(o: {
  collectionName: string;
  kind: DesignKind;
  count: number;
  textStyle?: TextStyle;
  ideas: string[];
  catalogue: string[];
}): string {
  const t = o.textStyle;
  const what =
    o.kind === "typo"
      ? `${o.count} slogans seuls (aucun personnage), à imprimer en grand sur un T-shirt`
      : o.kind === "illustration"
        ? `${o.count} concepts de personnages illustrés, sans slogan`
        : `${o.count} concepts « personnage + slogan »`;
  const lines = [
    "Tu écris pour Mauvaise Idée Studio, marque française d'humour illustré.",
    "Signature : « Des idées sérieusement pas sérieuses. » Impertinent mais jamais agressif.",
    "",
    `Collection : ${o.collectionName}.`,
    `Produis ${what}.`,
  ];
  if (t && o.kind !== "illustration") {
    lines.push(
      "",
      `Type de texte : ${t.name} (${t.tone}).`,
      `Consignes : ${t.instructions}`,
      `Longueur maximale : ${t.maxWords} mots.`,
      `Exemples du ton : ${t.examples.map((e) => `« ${e} »`).join(", ")}.`,
      "Règles typographiques françaises : espace avant : ; ! ?, ponctuation finale.",
    );
  }
  if (o.ideas.length) lines.push("", `Idées imposées à développer en priorité : ${o.ideas.join(" / ")}.`);
  if (o.catalogue.length) {
    lines.push(
      "",
      "Interdit (déjà au catalogue, ne pas reproduire ni paraphraser) :",
      ...o.catalogue.slice(0, 40).map((c) => `- ${c}`),
    );
  }
  lines.push(
    "",
    o.kind === "typo"
      ? 'Réponds en JSON : [{"slogan": "..."}]'
      : o.kind === "illustration"
        ? 'Réponds en JSON : [{"personnage": "...", "situation": "..."}]'
        : 'Réponds en JSON : [{"personnage": "...", "slogan": "..."}]',
  );
  return lines.join("\n");
}

export function buildRecraftPrompt(style: IllustrationStyle | undefined, character: string): string {
  if (!style) return character;
  const base = style.recraftBase === "custom" ? `style perso Recraft (${style.recraftStyleId || "à définir"})` : style.recraftBase;
  return `${character}. ${style.prompt}. Palette : ${style.palette.join(", ")}. Style : ${base}. Sans texte.`;
}
