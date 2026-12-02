import Script from "next/script";
import { getEnv } from "@/server/env";

/**
 * Cookie-free, privacy-friendly page analytics (Plausible-compatible script), behind
 * the ANALYTICS_ENABLED feature flag. Renders nothing unless enabled with a domain.
 * Only used on the public site, never on the dashboard.
 */
export function Analytics() {
  const env = getEnv();
  if (!env.ANALYTICS_ENABLED || !env.ANALYTICS_DOMAIN) return null;
  return (
    <Script
      defer
      data-domain={env.ANALYTICS_DOMAIN}
      src={env.ANALYTICS_SCRIPT_URL}
      strategy="afterInteractive"
    />
  );
}
