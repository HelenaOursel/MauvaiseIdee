// État réel des comptes branchés côté serveur (Recraft, Printify). Lecture seule, sans coût.

import { NextResponse } from "next/server";
import { ApiError, mask, printifyShops, printifyTokenExpiry, recraftMe, serpAccount } from "@/lib/server/services";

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
}

const message = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : String(e));

export async function GET() {
  const recraftToken = process.env.RECRAFT_API_TOKEN;
  const printifyToken = process.env.PRINTIFY_API_TOKEN;
  const serpToken = process.env.SERPAPI_API_KEY;

  const [recraft, printify, serpapi] = await Promise.all([
    (async (): Promise<StatusResponse["recraft"]> => {
      if (!recraftToken) return { configured: false, ok: false };
      try {
        const me = await recraftMe();
        return { configured: true, ok: true, name: me.name, credits: me.credits, secretHint: mask(recraftToken) };
      } catch (e) {
        return { configured: true, ok: false, error: message(e), secretHint: mask(recraftToken) };
      }
    })(),
    (async (): Promise<StatusResponse["printify"]> => {
      if (!printifyToken) return { configured: false, ok: false };
      try {
        const shops = await printifyShops();
        return { configured: true, ok: true, shops, expiresAt: printifyTokenExpiry(), secretHint: mask(printifyToken) };
      } catch (e) {
        return { configured: true, ok: false, error: message(e), secretHint: mask(printifyToken) };
      }
    })(),
    (async (): Promise<StatusResponse["serpapi"]> => {
      if (!serpToken) return { configured: false, ok: false };
      try {
        const a = await serpAccount();
        return { configured: true, ok: true, ...a, secretHint: mask(serpToken) };
      } catch (e) {
        return { configured: true, ok: false, error: message(e), secretHint: mask(serpToken) };
      }
    })(),
  ]);

  return NextResponse.json({ checkedAt: new Date().toISOString(), recraft, printify, serpapi } satisfies StatusResponse);
}
