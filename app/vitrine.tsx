"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SEGMENTOS } from "@/lib/segmentos";

export type Loja = {
  id: string; nome: string; segmento: string; bairro: string | null; produtos: string[];
  taxa_entrega?: number; tempo_estimado_min?: number | null;
};

const limpar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const icone = (s: string) => SEGMENTOS.find((x) => limpar(x.nome) === limpar(s))?.icone ?? "🏪";

export default function Vitrine({ lojas, demo, erro }: { lojas: Loja[]; demo: boolean; erro: boolean }) {
  const [busca, setBusca] = useState("");
  const [segmento, setSegmento] = useState("");
  const [endereco, setEndereco] = useState("");
  const [sacola, setSacola] = useState("");
  const termo = limpar(busca);

  useEffect(() => {
    setEndereco(localStorage.getItem("offfood-endereco") ?? "");
    setSacola(localStorage.getItem("offfood-sacola") ?? "");
  }, []);

  const visiveis = lojas.filter(
    (l) =>
      (!segmento || limpar(l.segmento) === limpar(segmento)) &&
      (!termo || [l.nome, ...l.produtos].some((t) => limpar(t).includes(termo))),
  );

  return (
    <>
      <header className="flex items-center gap-3 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-offfood.png" alt="OffFood" className="h-12 w-auto" />
        <label className="min-w-0 flex-1 text-xs text-neutral-500">
          Entregar em Porto Velho
          <input
            value={endereco}
            onChange={(e) => {
              setEndereco(e.target.value);
              localStorage.setItem("offfood-endereco", e.target.value);
            }}
            placeholder="📍 Rua, número e bairro"
            className="w-full border-b-2 border-ouro bg-transparent text-sm font-semibold text-neutral-900 outline-none"
          />
        </label>
        <Link href={sacola ? `/loja/${sacola}#carrinho` : "#lojas"} aria-label="Sacola" className="text-2xl">🛍️</Link>
      </header>

      <div id="busca" className="sticky top-0 z-10 -mx-4 bg-white px-4 py-2">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pratos ou lojas..."
          aria-label="Buscar pratos ou lojas"
          className="w-full rounded-full bg-neutral-100 px-5 py-3 outline-marca"
        />
      </div>

      <section className="my-3 rounded-2xl border-b-4 border-ouro bg-marca p-5 text-white">
        <h1 className="text-2xl font-black leading-tight">Delivery local em Porto Velho com preços justos</h1>
        <p className="mt-1 text-sm">As lojas não pagam comissão sobre as vendas.</p>
      </section>

      <nav aria-label="Categorias" className="flex gap-3 overflow-x-auto pb-2">
        {SEGMENTOS.map((s) => (
          <button key={s.nome} type="button" aria-pressed={segmento === s.nome}
            onClick={() => setSegmento(segmento === s.nome ? "" : s.nome)}
            className="w-20 shrink-0 text-center text-xs font-medium">
            <span className={`mx-auto mb-1 grid size-16 place-items-center rounded-2xl text-3xl ${segmento === s.nome ? "bg-orange-100 ring-2 ring-marca" : "bg-neutral-100"}`}>
              {s.icone}
            </span>
            {s.nome}
          </button>
        ))}
      </nav>

      <h2 id="lojas" className="mt-4 text-lg font-bold">Lojas</h2>
      {demo && <p className="mt-2 rounded-xl bg-amber-100 p-3 text-sm">Ainda não há lojas abertas. Abaixo há apenas exemplos, que não recebem pedidos.</p>}
      {erro && <p className="py-10 text-center">Não foi possível carregar as lojas. Tente novamente em instantes.</p>}
      {!erro && visiveis.length === 0 && <p className="py-10 text-center text-neutral-500">Nenhuma loja encontrada. Tente outra busca.</p>}

      <ul className="divide-y divide-neutral-100">
        {visiveis.map((l) => (
          <li key={l.id} className="relative flex items-center gap-4 py-4">
            <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-neutral-100 text-4xl">{icone(l.segmento)}</span>
            <div className="min-w-0">
              <h3 className="truncate font-bold">{l.nome}</h3>
              <p className="truncate text-sm text-neutral-500">
                <span className="font-semibold text-amber-600">★ {demo ? "Exemplo" : "Novo"}</span> · {l.segmento}
              </p>
              {!demo && (
                <p className="mt-1 text-sm text-neutral-500">
                  {l.tempo_estimado_min ? `${l.tempo_estimado_min} min · ` : ""}
                  {Number(l.taxa_entrega) > 0
                    ? `Entrega ${Number(l.taxa_entrega).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                    : <span className="rounded-full bg-beneficio px-2 py-0.5 text-xs font-bold text-neutral-900">Entrega Grátis</span>}
                </p>
              )}
            </div>
            {!demo && <Link href={`/loja/${l.id}`} aria-label={`Ver cardápio de ${l.nome}`} className="absolute inset-0" />}
          </li>
        ))}
      </ul>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-neutral-200 bg-white pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-xs sm:hidden">
        <Link href="/">🏠<br />Início</Link>
        <a href="#busca" onClick={() => document.querySelector<HTMLInputElement>("#busca input")?.focus()}>🔍<br />Busca</a>
        <Link href="/lojista">🏪<br />Lojista</Link>
      </nav>
      <Link href="/lojista" className="mt-6 hidden text-sm underline sm:block">Sou lojista</Link>
    </>
  );
}
