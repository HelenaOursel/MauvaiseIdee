// Stockage local des images générées (data/images) : état et nettoyage des fichiers orphelins.

import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { IMAGES_DIR } from "@/lib/server/services";

export const dynamic = "force-dynamic";

const NAME = /^[A-Za-z0-9_-]+\.(svg|png|webp|jpg)$/;

async function listImages(): Promise<{ file: string; bytes: number }[]> {
  try {
    const files = (await readdir(IMAGES_DIR)).filter((f) => NAME.test(f));
    return Promise.all(files.map(async (file) => ({ file, bytes: (await stat(path.join(IMAGES_DIR, file))).size })));
  } catch {
    return []; // dossier pas encore créé
  }
}

export interface ImagesInfo {
  count: number;
  bytes: number;
  files: string[];
}

export async function GET() {
  const list = await listImages();
  return NextResponse.json({
    count: list.length,
    bytes: list.reduce((n, f) => n + f.bytes, 0),
    files: list.map((f) => f.file),
  } satisfies ImagesInfo);
}

/** Supprime les images qui ne sont plus utilisées par aucun design. Corps : { keep: string[] }. */
export async function DELETE(req: Request) {
  let keep: unknown;
  try {
    ({ keep } = (await req.json()) as { keep?: unknown });
  } catch {
    return NextResponse.json({ error: "Corps JSON attendu" }, { status: 400 });
  }
  if (!Array.isArray(keep) || !keep.every((k) => typeof k === "string")) {
    return NextResponse.json({ error: "« keep » doit être une liste de noms de fichiers" }, { status: 400 });
  }
  const kept = new Set(keep);
  const list = await listImages();
  const removed = list.filter((f) => !kept.has(f.file));
  await Promise.all(removed.map((f) => unlink(path.join(IMAGES_DIR, f.file))));
  return NextResponse.json({ removed: removed.length, bytes: removed.reduce((n, f) => n + f.bytes, 0) });
}
