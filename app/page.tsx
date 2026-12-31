import { createClient } from "@/lib/supabase/server";

export default async function Vitrine() {
  const supabase = await createClient();
  const { data: lojas, error } = await supabase
    .from("vitrine_lojas_ativas")
    .select("id, nome, segmento, bairro")
    .order("nome");

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-bold text-orange-600">OFFFOOD</h1>
      <p className="mb-6 text-neutral-600">Delivery local em Porto Velho - RO</p>
      {error ? (
        <p>Não foi possível carregar as lojas. Tente novamente.</p>
      ) : !lojas?.length ? (
        <p>Nenhuma loja aberta no momento.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lojas.map((l) => (
            <li key={l.id} className="rounded-xl border bg-white p-4">
              <h2 className="font-semibold">{l.nome}</h2>
              <p className="text-sm text-neutral-500">
                {[l.segmento, l.bairro].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
