import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sql.js"],
  outputFileTracingIncludes: {
    "/**": [
      "./data/admitpath.db",
      "./data/extracted/extraction_report.json",
      "./node_modules/sql.js/dist/sql-wasm.wasm",
    ],
  },
  outputFileTracingExcludes: {
    "/**": [
      "./School Brochures/**",
      "./Admission Guidance Platform UI Blueprint-png/**",
      "./scripts/**",
      "./data/extracted/extracted_data.json",
      "./node_modules/@libsql/linux-*/**",
      "./node_modules/@libsql/darwin-*/**",
      "./node_modules/@libsql/win32-*/**",
    ],
  },
};

export default nextConfig;
