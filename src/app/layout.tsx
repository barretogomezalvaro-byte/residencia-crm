import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "REB CRM",
  description: "CRM for REB, a fictional student residence in Madrid",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-800 antialiased">
        <header className="sticky top-0 z-20 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
          <div className="mx-auto max-w-6xl px-4 pt-3 sm:px-6">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="rounded bg-teal-800 px-1.5 py-0.5 text-sm font-bold tracking-wider text-white">REB</span>
              <span className="text-sm font-medium text-stone-700">Residencias Estudiantiles Barreto · Resident CRM</span>
            </Link>
            <div className="mt-2">
              <Nav />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-stone-500 sm:px-6">
          REB is a fictional student residence in Madrid. Every name, email and phone in this app is invented. Individual project ·
          Data Driven Marketing · ESIC University · Álvaro Barreto.
        </footer>
      </body>
    </html>
  );
}
