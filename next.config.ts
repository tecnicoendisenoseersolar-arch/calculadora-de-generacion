import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack:{root:process.cwd()},
  outputFileTracingRoot:process.cwd(),
  // Next's server bootstrap imports these framework boundaries at runtime.
  outputFileTracingIncludes:{'/*':['./node_modules/next/dist/lib/framework/*.js','./public/diagrams-logo.png']},
  // Development identities and private assets must never enter a deployment bundle.
  outputFileTracingExcludes:{'/*':['./work/**/*','./.env*']},
};

export default nextConfig;
