import { NoesisStartupMark } from '@/components/shared/NoesisStartupMark';

export default function Loading() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground" aria-busy="true">
      <div role="status" className="grid justify-items-center gap-3 text-center">
        <NoesisStartupMark className="font-headline text-5xl font-bold tracking-tight" />
        <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">Turn thought into understanding</p>
      </div>
    </main>
  );
}
