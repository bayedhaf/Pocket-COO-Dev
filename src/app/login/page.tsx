import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getEnv } from "@/server/env";

export const metadata = { title: "Sign in · Pocket COO" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const bot = getEnv().TELEGRAM_BOT_USERNAME;
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Sign in to Pocket COO</h1>
          </CardTitle>
          <CardDescription>Your dashboard login comes from your Telegram bot.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {params.error === "link" && (
            <Alert variant="destructive">
              <AlertDescription>
                That login link has expired or was already used. Send /login again.
              </AlertDescription>
            </Alert>
          )}
          {params.deleted === "1" && (
            <Alert>
              <AlertDescription>Your shop and all its data were deleted.</AlertDescription>
            </Alert>
          )}
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>
              Open your bot in Telegram
              {bot ? (
                <>
                  {" "}
                  (
                  <a
                    className="font-medium underline underline-offset-4"
                    href={`https://t.me/${bot}`}
                  >
                    @{bot}
                  </a>
                  )
                </>
              ) : null}
              .
            </li>
            <li>
              Send <code className="rounded bg-muted px-1">/login</code>.
            </li>
            <li>Tap “Open dashboard”. The link works once and expires after 15 minutes.</li>
          </ol>
        </CardContent>
      </Card>
    </main>
  );
}
