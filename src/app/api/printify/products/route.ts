// Création et publication réelles de produits Printify (écrit sur le compte : seulement sur action explicite).
//   POST { action: "create", shopId, designId, image, items[], publish }  → envoie le fichier, crée un produit par support,
//                                                                            et l'envoie au canal de vente si publish
//   POST { action: "publish", shopId, productIds[] }                      → envoie au canal de vente (Etsy…)
//   GET  ?shop=…&ids=a,b                                                  → état de publication des produits

import { NextResponse } from "next/server";
import {
  ApiError,
  printifyCreateProduct,
  printifyProduct,
  printifyPublish,
  printifyShops,
  printifyUpload,
  type NewPrintifyProduct,
} from "@/lib/server/services";

export const dynamic = "force-dynamic";

export interface CreateItem extends NewPrintifyProduct {
  supportId: string;
  /** false : produit créé chez Printify mais pas envoyé au canal de vente. */
  publish?: boolean;
}

export interface CreateResult {
  supportId: string;
  productId?: string;
  published?: boolean;
  error?: string;
}

export interface ProductState {
  id: string;
  locked?: boolean;
  externalId?: string;
  handle?: string;
  error?: string;
}

const fail = (e: unknown) => {
  const status = e instanceof ApiError ? e.status : 500;
  return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: status >= 400 ? status : 500 });
};

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** La boutique doit appartenir au compte : évite d'écrire ailleurs par erreur. */
async function checkShop(shopId: unknown) {
  const id = Number(shopId);
  const shops = await printifyShops();
  const shop = shops.find((s) => s.id === id);
  if (!shop) throw new ApiError("Boutique Printify inconnue : choisis-en une dans Comptes", 400);
  return shop;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide" }, { status: 400 });
  }

  try {
    const shop = await checkShop(body.shopId);

    if (body.action === "publish") {
      const ids = (Array.isArray(body.productIds) ? body.productIds : []).filter((x): x is string => typeof x === "string");
      if (!ids.length) return NextResponse.json({ error: "Aucun produit à publier" }, { status: 400 });
      if (shop.sales_channel === "disconnected") {
        return NextResponse.json({ error: "Aucun canal de vente relié à cette boutique Printify" }, { status: 400 });
      }
      const results = [];
      for (const id of ids) {
        try {
          await printifyPublish(shop.id, id);
          results.push({ productId: id, ok: true });
        } catch (e) {
          results.push({ productId: id, ok: false, error: msg(e) });
        }
      }
      return NextResponse.json({ results });
    }

    if (body.action !== "create") return NextResponse.json({ error: "Action inconnue" }, { status: 400 });

    const image = typeof body.image === "string" ? body.image.replace(/^data:image\/\w+;base64,/, "") : "";
    const items = (Array.isArray(body.items) ? body.items : []) as CreateItem[];
    const designId = String(body.designId ?? "design").replace(/[^A-Za-z0-9_-]/g, "");
    if (!image || !items.length) return NextResponse.json({ error: "Fichier d'impression ou supports manquants" }, { status: 400 });
    for (const it of items) {
      if (!it.blueprintId || !it.providerId || !it.variantIds?.length || !(it.price > 0) || !it.title?.trim()) {
        return NextResponse.json({ error: `Support « ${it.supportId} » incomplet (modèle, fournisseur, variantes, prix ou titre)` }, { status: 400 });
      }
    }

    const upload = await printifyUpload(`${designId}.png`, image);
    const publish = body.publish === true && shop.sales_channel !== "disconnected";
    const results: CreateResult[] = [];
    for (const it of items) {
      try {
        const { supportId: _s, publish: _p, ...product } = it; // eslint-disable-line @typescript-eslint/no-unused-vars
        const created = await printifyCreateProduct(shop.id, upload.id, {
          ...product,
          title: it.title.slice(0, 140),
          tags: (it.tags ?? []).slice(0, 13),
        });
        let published = false;
        if (publish && it.publish !== false) {
          try {
            await printifyPublish(shop.id, created.id);
            published = true;
          } catch (e) {
            results.push({ supportId: it.supportId, productId: created.id, published: false, error: `Créé, mais envoi à ${shop.sales_channel} refusé : ${msg(e)}` });
            continue;
          }
        }
        results.push({ supportId: it.supportId, productId: created.id, published });
      } catch (e) {
        results.push({ supportId: it.supportId, error: msg(e) });
      }
    }
    return NextResponse.json({ image: { id: upload.id, width: upload.width, height: upload.height }, salesChannel: shop.sales_channel, results });
  } catch (e) {
    return fail(e);
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const shopId = Number(url.searchParams.get("shop"));
  const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 50);
  if (!shopId || !ids.length) return NextResponse.json({ error: "Paramètres shop et ids requis" }, { status: 400 });
  const products: ProductState[] = [];
  for (const id of ids) {
    try {
      const p = await printifyProduct(shopId, id);
      products.push({ id, locked: p.is_locked, externalId: p.external?.id, handle: p.external?.handle });
    } catch (e) {
      products.push({ id, error: msg(e) });
    }
  }
  return NextResponse.json({ products });
}
