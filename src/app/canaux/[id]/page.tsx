// Page de réglages d'un canal : /canaux/printify, /canaux/etsy, /canaux/amazon…

import { notFound } from "next/navigation";
import { ChannelPage } from "@/components/ChannelPage";
import { CHANNEL_CATALOG } from "@/lib/channels";
import type { ChannelId } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return CHANNEL_CATALOG.map((c) => ({ id: c.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!CHANNEL_CATALOG.some((c) => c.id === id)) notFound();
  return <ChannelPage id={id as ChannelId} />;
}
