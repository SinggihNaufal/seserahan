import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CornerBotanical } from "@/components/ui/BotanicalAccent";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-ivory">
      <CornerBotanical className="absolute -top-6 -right-8 hidden h-56 w-56 text-sage/25 sm:block" />
      <CornerBotanical className="absolute -bottom-8 -left-8 hidden h-52 w-52 rotate-180 text-dusty-rose/30 sm:block" />

      <header className="page-container relative z-10 flex h-16 items-center">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke beranda
        </Link>
      </header>
      <main
        id="main-content"
        className="relative z-10 flex flex-1 items-center justify-center px-5 py-8 sm:py-12"
      >
        {children}
      </main>
    </div>
  );
}
