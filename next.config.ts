import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/cv": ["./public/editor/cv_editor_caio_bilingual.html"],
  },
};

export default nextConfig;
