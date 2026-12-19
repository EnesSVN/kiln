import type { NextConfig } from "next";

// Studio'nun kendi ayarı boş: varsayılanlar yetiyor. İndirilen projenin
// next.config'i ayrı bir şablondan geliyor (template/).
//
// agentRules / agentUpgrade: `next dev` her açılışta proje köküne
// AGENTS.md yazıyordu; depoda izlenmeyen dosya olarak kalıyordu.
//
// devIndicators: geliştirme modunun sol alt rozeti dar ekranda editörün
// "Bloklar" düğmesini örtüyordu.
const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
