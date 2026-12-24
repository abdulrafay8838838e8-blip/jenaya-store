import { Logo } from "@/components/ui/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="gingham grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-tile bg-ivory p-7 shadow-lift sm:p-10">
        <Logo className="mb-7 h-14" />
        {children}
      </div>
    </main>
  );
}
