import Home from "./home";
import { defaults } from "@/lib/commerce/catalog";
import { database } from "@/lib/commerce/db";
import { settings } from "@/lib/commerce/service";

export const dynamic = "force-dynamic";

export default async function Page() {
  let config = defaults;
  if (process.env.SITE_DATABASE_URL) {
    try { config = await settings(database()); }
    catch { config = { ...defaults, promotion: false, holiday: false }; }
  }
  return <Home initialConfig={config} />;
}
