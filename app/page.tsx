import Link from "next/link";

const cards = [
  { href: "/about", title: "About", text: "What this project is and who's on the team." },
  { href: "/dashboard", title: "Dashboard", text: "The main working view of the app." },
  { href: "/items", title: "Items", text: "Rows from the Supabase items table." },
] as const;

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-3xl font-bold">Les (Ekpathon)</h1>
        <p className="mt-2 opacity-80">
          One-line project description goes here.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-lg border border-black/10 p-5 transition-colors hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            <h2 className="font-semibold">{card.title} &rarr;</h2>
            <p className="mt-1 text-sm opacity-80">{card.text}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
