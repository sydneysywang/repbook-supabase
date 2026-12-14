import { Glow } from "@/components/glow";
import { Wordmark } from "@/components/wordmark";

// Warm glow frame for every /auth/* page: wordmark, page glow, one column.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative isolate min-h-svh overflow-x-clip">
      <div className="mx-auto flex min-h-svh w-full max-w-sm flex-col px-6 py-6">
        <header className="flex items-center border-b border-foreground/15 pb-4">
          <Wordmark />
        </header>
        <main className="relative flex-1 pb-12 pt-[10vh]">
          <Glow />
          {children}
        </main>
      </div>
    </div>
  );
}
