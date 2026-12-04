"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Overview"],
  ["/contacts", "Contacts"],
  ["/segments", "Segments"],
  ["/quality", "Data quality"],
  ["/model", "Data model"],
  ["/activation", "Activation plan"],
  ["/ai-log", "AI log"],
] as const;

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1 text-sm">
      {LINKS.map(([href, label]) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 transition ${active ? "bg-teal-800 text-white" : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
