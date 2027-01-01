import Link from "next/link";

export default function Legal({ titulo, secoes }: { titulo: string; secoes: [string, string][] }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/" className="text-sm underline">← Vitrine</Link>
      <h1 className="mt-3 text-2xl font-black text-orange-600">{titulo}</h1>
      <p className="text-sm text-neutral-500">Atualizado em 31 de dezembro de 2026.</p>
      {secoes.map(([t, texto]) => (
        <section key={t} className="mt-5">
          <h2 className="font-bold">{t}</h2>
          <p className="text-neutral-700">{texto}</p>
        </section>
      ))}
    </main>
  );
}
