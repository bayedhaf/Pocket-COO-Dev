import { signInAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Sign in · Pocket COO" };

/**
 * The login link opens this page; the token is only used when the button is pressed,
 * so link previewers or scanners that fetch the URL can't use it up.
 */
export default async function MagicLinkPage({ searchParams }: PageProps<"/auth/magic">) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Pocket COO</h1>
          </CardTitle>
          <CardDescription>Continue to your dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={signInAction}>
            <input type="hidden" name="token" value={value} />
            <Button type="submit" size="lg" className="w-full">
              Sign in
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
