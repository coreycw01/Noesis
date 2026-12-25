import Link from 'next/link';

export const metadata = { title: 'Page not found | Noesis' };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
      <section className="w-full max-w-lg text-center">
        <p className="font-headline text-xl font-semibold italic text-muted-foreground">Noesis</p>
        <h1 className="mt-4 font-headline text-3xl font-semibold">This page does not exist</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">The link may be old or mistyped. Your saved work is not affected.</p>
        <Link href="/home/" className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border bg-card px-5 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Open Noesis</Link>
      </section>
    </main>
  );
}
