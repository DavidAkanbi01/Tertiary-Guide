import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  outputFileTracingExcludes: {
    "/**": [
      "./School Brochures/**",
      "./Admission Guidance Platform UI Blueprint-png/**",
      "./scripts/**",
      "./data/extracted/extracted_data.json",
    ],
  },
};

export default nextConfig;
