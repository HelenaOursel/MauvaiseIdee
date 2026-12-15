// Pilotage de Chrome pour les sites sans API de dépôt (Spreadshirt, Adobe Stock).
// Chaque site a son propre profil Chrome dans data/browser/<site> (non versionné) : on s'y connecte une fois
// à la main dans une vraie fenêtre, la session est ensuite réutilisée par les scripts.
// Aucun contournement de protection anti-robot : si un site bloque, on revient à l'envoi assisté.

import { rm } from "node:fs/promises";
import path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright-core";

export const PROFILES_DIR = path.join(process.cwd(), "data", "browser");

const DEFAULT_CHROME: Record<string, string> = {
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  linux: "/usr/bin/google-chrome",
};
export const chromePath = () => process.env.CHROME_PATH ?? DEFAULT_CHROME[process.platform] ?? DEFAULT_CHROME.linux;

export type ScriptSite = "spreadshirt" | "adobestock";
export const isScriptSite = (s: unknown): s is ScriptSite => s === "spreadshirt" || s === "adobestock";

interface SiteDef {
  name: string;
  loginUrl: string;
  checkUrl: string;
  /** Vrai si la page montre une session ouverte. */
  loggedIn: (page: Page) => Promise<boolean>;
}

export const SITES: Record<ScriptSite, SiteDef> = {
  spreadshirt: {
    name: "Spreadshirt",
    loginUrl: "https://partner.spreadshirt.fr/login",
    checkUrl: "https://partner.spreadshirt.fr/designs",
    // L'espace partenaire renvoie vers /login sans session.
    loggedIn: async (page) => {
      const u = new URL(page.url());
      return u.hostname === "partner.spreadshirt.fr" && !u.pathname.startsWith("/login");
    },
  },
  adobestock: {
    name: "Adobe Stock",
    loginUrl: "https://contributor.stock.adobe.com/",
    checkUrl: "https://contributor.stock.adobe.com/",
    // Sans session, le portail affiche un bouton « Sign in / Se connecter ».
    loggedIn: async (page) => {
      if (!page.url().startsWith("https://contributor.stock.adobe.com")) return false;
      const signIn = await page.getByRole("button", { name: /^(sign in|se connecter|connexion)$/i }).count();
      const signInLink = await page.getByRole("link", { name: /^(sign in|se connecter|connexion)$/i }).count();
      return signIn + signInLink === 0;
    },
  },
};

export type SessionState = "inconnu" | "connecte" | "deconnecte" | "connexion" | "verification" | "erreur";

interface SiteRuntime {
  state: SessionState;
  checkedAt?: string;
  error?: string;
  busy?: Promise<unknown>;
}

// État en mémoire du serveur (un seul processus local).
const runtime: Record<ScriptSite, SiteRuntime> = { spreadshirt: { state: "inconnu" }, adobestock: { state: "inconnu" } };

export const siteStatus = (site: ScriptSite) => {
  const r = runtime[site];
  return { state: r.state, checkedAt: r.checkedAt, error: r.error, busy: !!r.busy };
};

const profileDir = (site: ScriptSite) => path.join(PROFILES_DIR, site);

export function openContext(site: ScriptSite, headless: boolean): Promise<BrowserContext> {
  return chromium.launchPersistentContext(profileDir(site), {
    executablePath: chromePath(),
    headless,
    locale: "fr-FR",
    viewport: headless ? { width: 1440, height: 1000 } : null,
  });
}

/** Une seule opération à la fois par profil (Chrome refuse deux fenêtres sur le même profil). */
export async function exclusive<T>(site: ScriptSite, job: () => Promise<T>): Promise<T> {
  const r = runtime[site];
  if (r.busy) throw new Error(`${SITES[site].name} est déjà utilisé par une autre opération`);
  const p = job();
  r.busy = p;
  try {
    return await p;
  } finally {
    r.busy = undefined;
  }
}

/** Vérifie la session sans fenêtre visible. */
export function checkSession(site: ScriptSite) {
  const r = runtime[site];
  r.state = "verification";
  return exclusive(site, async () => {
    const ctx = await openContext(site, true);
    try {
      const page = ctx.pages()[0] ?? (await ctx.newPage());
      await page.goto(SITES[site].checkUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.waitForTimeout(4000);
      const ok = await SITES[site].loggedIn(page);
      Object.assign(r, { state: ok ? "connecte" : "deconnecte", checkedAt: new Date().toISOString(), error: undefined });
      return ok;
    } catch (e) {
      Object.assign(r, { state: "erreur", checkedAt: new Date().toISOString(), error: e instanceof Error ? e.message.split("\n")[0] : String(e) });
      return false;
    } finally {
      await ctx.close().catch(() => undefined);
    }
  }).catch((e) => {
    if (r.state === "verification") Object.assign(r, { state: "erreur", error: e instanceof Error ? e.message : String(e) });
    return false;
  });
}

/**
 * Ouvre une vraie fenêtre Chrome sur la page de connexion : l'utilisatrice se connecte elle-même
 * (identifiants, double authentification, captcha éventuel). On attend la session jusqu'à 10 minutes.
 */
export function startLogin(site: ScriptSite) {
  const r = runtime[site];
  if (r.busy) throw new Error(`${SITES[site].name} est déjà utilisé par une autre opération`);
  r.state = "connexion";
  r.error = undefined;
  void exclusive(site, async () => {
    const ctx = await openContext(site, false);
    try {
      const page = ctx.pages()[0] ?? (await ctx.newPage());
      await page.goto(SITES[site].loginUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
      const deadline = Date.now() + 10 * 60 * 1000;
      while (Date.now() < deadline) {
        if (page.isClosed()) break;
        await page.waitForTimeout(2000).catch(() => undefined);
        if (page.isClosed()) break;
        if (await SITES[site].loggedIn(page).catch(() => false)) {
          await page.waitForTimeout(3000).catch(() => undefined); // laisse le site enregistrer la session
          Object.assign(r, { state: "connecte", checkedAt: new Date().toISOString() });
          return;
        }
      }
      Object.assign(r, { state: "deconnecte", checkedAt: new Date().toISOString(), error: "Connexion non terminée (fenêtre fermée ou délai dépassé)" });
    } finally {
      await ctx.close().catch(() => undefined);
    }
  }).catch((e) => Object.assign(r, { state: "erreur", error: e instanceof Error ? e.message.split("\n")[0] : String(e) }));
}

/** Oublie la session : supprime le profil Chrome du site. */
export async function forgetSession(site: ScriptSite) {
  await exclusive(site, () => rm(profileDir(site), { recursive: true, force: true }));
  Object.assign(runtime[site], { state: "deconnecte", checkedAt: new Date().toISOString(), error: undefined });
}
