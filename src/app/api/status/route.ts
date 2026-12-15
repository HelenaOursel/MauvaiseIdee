// État réel des comptes branchés côté serveur (Recraft, Printify). Lecture seule, sans coût.

import { NextResponse } from "next/server";
import {
  ApiError,
  mask,
  pinterestAccount,
  pinterestBoards,
  pinterestSandbox,
  recraftMe,
  serpAccount,
} from "@/lib/server/services";

export const dynamic = "force-dynamic";

export interface ServiceStatus {
  configured: boolean;
  ok: boolean;
  error?: string;
  secretHint?: string;
}

export interface StatusResponse {
  checkedAt: string;
  recraft: ServiceStatus & { name?: string; credits?: number };
  printify: ServiceStatus & { shops?: { id: number; title: string; sales_channel: string }[]; expiresAt?: string };
  serpapi: ServiceStatus & { plan?: string; left?: number; perMonth?: number };
  pinterest: ServiceStatus & { username?: string; boards?: { id: string; name: string }[]; sandbox?: boolean };
}

const message = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : String(e));

export async function GET() {
  const recraftToken = process.env.RECRAFT_API_TOKEN;
  const serpToken = process.env.SERPAPI_API_KEY;
  const pinterestToken = process.env.PINTEREST_ACCESS_TOKEN;

  const [recraft, printify, serpapi, pinterest] = await Promise.all([
    (async (): Promise<StatusResponse["recraft"]> => {
      if (!recraftToken) return { configured: false, ok: false };
      try {
        const me = await recraftMe();
        return { configured: true, ok: true, name: me.name, credits: me.credits, secretHint: mask(recraftToken) };
      } catch (e) {
        return { configured: true, ok: false, error: message(e), secretHint: mask(recraftToken) };
      }
    })(),
    // Printify a été retiré de l'application : plus aucun appel.
    Promise.resolve<StatusResponse["printify"]>({ configured: false, ok: false }),
    (async (): Promise<StatusResponse["serpapi"]> => {
      if (!serpToken) return { configured: false, ok: false };
      try {
        const a = await serpAccount();
        return { configured: true, ok: true, ...a, secretHint: mask(serpToken) };
      } catch (e) {
        return { configured: true, ok: false, error: message(e), secretHint: mask(serpToken) };
      }
    })(),
    (async (): Promise<StatusResponse["pinterest"]> => {
      if (!pinterestToken) return { configured: false, ok: false };
      const sandbox = pinterestSandbox();
      try {
        const [me, boards] = await Promise.all([pinterestAccount(), pinterestBoards()]);
        return { configured: true, ok: true, username: me.username, boards, sandbox, secretHint: mask(pinterestToken) };
      } catch (e) {
        return { configured: true, ok: false, error: message(e), sandbox, secretHint: mask(pinterestToken) };
      }
    })(),
  ]);

  return NextResponse.json({ checkedAt: new Date().toISOString(), recraft, printify, serpapi, pinterest } satisfies StatusResponse);
}
