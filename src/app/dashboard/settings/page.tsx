import { PageHeader } from "@/components/dashboard/parts";
import { DeleteShopForm, SettingsForm } from "@/components/dashboard/settings-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireShopDb } from "@/server/auth/session";
import { getShop } from "@/server/dashboard/queries";
import { getEnv } from "@/server/env";
import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES } from "@/server/i18n";
import { SUPPORTED_CURRENCIES } from "@/server/money";

export const metadata = { title: "Settings · Pocket COO" };

export default async function SettingsPage() {
  const db = await requireShopDb();
  const shop = await getShop(db);
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Business</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsForm
              values={{
                name: shop.name ?? "",
                currency: shop.currency,
                language: shop.language,
                remindersEnabled: shop.remindersEnabled,
                reminderMaxSends: shop.reminderMaxSends,
                reminderIntervalDays: shop.reminderIntervalDays,
                aiDailyCallCap: shop.aiDailyCallCap,
              }}
              currencies={[...SUPPORTED_CURRENCIES]}
              languages={SUPPORTED_LANGUAGES.map((code) => [code, LANGUAGE_NAMES[code]])}
              defaultAiCap={getEnv().AI_DAILY_CALL_CAP}
            />
          </CardContent>
        </Card>
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>
              <h2>Delete my data</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DeleteShopForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
