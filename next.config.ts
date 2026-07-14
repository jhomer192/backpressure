import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Claude Agent SDK ships native binaries and must not be bundled — keep
  // it external so its subprocess resolves at runtime on the server.
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk"],
};

export default nextConfig;
