import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack:{root:process.cwd()},
  outputFileTracingRoot:process.cwd(),
  // Development identities and private assets must never enter a deployment bundle.
  outputFileTracingExcludes:{'/*':['./work/**/*','./.env*']},
};

export default nextConfig;
