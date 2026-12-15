import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pilotage de Chrome (Spreadshirt, Adobe Stock) : chargé tel quel par Node, pas empaqueté.
  serverExternalPackages: ["playwright-core"],
};

export default nextConfig;
