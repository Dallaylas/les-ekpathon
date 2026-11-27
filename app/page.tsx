import Link from "next/link";
import { InstallPrompt } from "@/components/install-prompt";

const cards = [
  { href: "/dashboard", title: "Dashboard", text: "The main working view of the app." },
  { href: "/items", title: "Items", text: "Rows from the Supabase items table." },
  { href: "/about", title: "About", text: "What this project is and who's on the team." },
] as const;

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="text-3xl font-bold">Les (Ekpathon)</h1>
        <p className="mt-2 opacity-80">One-line project description goes here.</p>
      </section>

      <InstallPrompt />

      <ul className="divide-y divide-black/10 overflow-hidden rounded-2xl border border-black/10 dark:divide-white/15 dark:border-white/15">
        {cards.map((card) => (
          <li key={card.href}>
            <Link
              href={card.href}
              className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 active:bg-black/5 dark:active:bg-white/10"
            >
              <span>
                <span className="block font-semibold">{card.title}</span>
                <span className="block text-sm opacity-70">{card.text}</span>
              </span>
              <span aria-hidden="true" className="text-xl opacity-40">
                &rsaquo;
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
