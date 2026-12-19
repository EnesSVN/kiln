import type { NextConfig } from "next";

// The studio's own config is empty: the defaults are enough. The
// downloaded project's next.config comes from a separate template
// (template/).
//
// agentRules / agentUpgrade: `next dev` wrote AGENTS.md to the project
// root on every start; it stayed in the repo as an untracked file.
//
// devIndicators: the development-mode badge at the bottom left covered the
// editor's "Blocks" button on narrow screens.
const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
