import { connection } from "next/server";
import { Suspense } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type Item = {
  id: string;
  name: string;
  created_at: string;
};

export default function ItemsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Items</h1>
      <p className="mt-2 opacity-80">Rows from the Supabase items table.</p>

      <div className="mt-6">
        <Suspense fallback={<p className="opacity-70">Loading items…</p>}>
          <ItemsList />
        </Suspense>
      </div>
    </div>
  );
}

async function ItemsList() {
  // Always render at request time, so the result reflects the live table
  // and current env config instead of whatever existed at build time.
  await connection();

  if (!isSupabaseConfigured()) {
    return (
      <Notice>
        Supabase isn&apos;t configured yet. Copy <code>.env.example</code> to{" "}
        <code>.env</code>, add your project URL and anon key, then restart the
        dev server.
      </Notice>
    );
  }

  const supabase = await createClient();

  let items: Item[] | null = null;
  let failed = false;
  try {
    const { data, error } = await supabase
      .from("items")
      .select("id, name, created_at")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Failed to load items:", error.message);
      failed = true;
    } else {
      items = data;
    }
  } catch (err) {
    console.error("Failed to load items:", err);
    failed = true;
  }

  if (failed) {
    return (
      <Notice>
        Couldn&apos;t load items. The <code>items</code> table may not exist
        yet: run <code>database/migrations/0001_create_items.sql</code> in your
        Supabase project.
      </Notice>
    );
  }

  if (!items || items.length === 0) {
    return (
      <Notice>
        No items yet. Add a row to the <code>items</code> table in Supabase and
        refresh.
      </Notice>
    );
  }

  return (
    <ul className="divide-y divide-black/10 overflow-hidden rounded-2xl border border-black/10 dark:divide-white/15 dark:border-white/15">
      {items.map((item) => (
        <li key={item.id} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
          <span>{item.name}</span>
          <time dateTime={item.created_at} className="text-sm opacity-60">
            {new Date(item.created_at).toLocaleDateString()}
          </time>
        </li>
      ))}
    </ul>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-black/20 p-4 text-sm dark:border-white/25">
      {children}
    </p>
  );
}
