import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/productUrl";

// robots.txt only changes on deploy, so it is generated at build time.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/orders", "/account"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
