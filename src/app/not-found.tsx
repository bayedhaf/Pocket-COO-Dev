import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { siteCopy } from "@/lib/site";

export default function NotFound() {
  const { notFound } = siteCopy();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-3xl font-bold tracking-tight">{notFound.title}</h1>
      <p className="max-w-md text-muted-foreground">{notFound.body}</p>
      <Link href="/" className={buttonVariants()}>
        {notFound.home}
      </Link>
    </main>
  );
}
