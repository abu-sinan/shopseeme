import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },

  experimental: {
    // Next.js defaults Server Action request bodies to a 1MB cap.
    // uploadProductImage (src/app/admin/products/actions.ts) accepts
    // images up to 5MB — without raising this, most real product photos
    // would be silently rejected with a "Body exceeded 1 MB limit" error
    // despite passing every check in the app's own code. Set above 5MB to
    // leave headroom for multipart/form-data framing overhead.
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
