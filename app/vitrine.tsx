"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SEGMENTOS } from "@/lib/segmentos";
import { LogoCabecalho } from "./logo";
import Carrossel from "./carrossel";
import SeloBalcao from "./selo-balcao";

export type Loja = {
  id: string; nome: string; segmento: string; bairro: string | null; produtos: string[];
  taxa_entrega?: number; tempo_estimado_min?: number | null; logo_url?: string | null;
  balcao_completo?: boolean;
};

const limpar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const icone = (s: string) => SEGMENTOS.find((x) => limpar(x.nome) === limpar(s))?.icone ?? "🏪";

export default function Vitrine({ lojas, demo, erro }: { lojas: Loja[]; demo: boolean; erro: boolean }) {
  const [busca, setBusca] = useState("");
  const [segmento, setSegmento] = useState("");
  const [endereco, setEndereco] = useState("");
  const [soBalcao, setSoBalcao] = useState(false);
  const termo = limpar(busca);

  useEffect(() => {
    setEndereco(localStorage.getItem("offfood-endereco") ?? "");
  }, []);

  const visiveis = lojas.filter(
    (l) =>
      (!segmento || limpar(l.segmento) === limpar(segmento)) &&
      (!soBalcao || l.balcao_completo) &&
      (!termo || [l.nome, ...l.produtos].some((t) => limpar(t).includes(termo))),
  );

  return (
    <>
      <header className="space-y-2 pt-3">
        <LogoCabecalho />
        <p className="text-[11px] font-semibold">0% DE COMISSÃO • ENTREGA LOCAL</p>
        <label className="block text-xs text-neutral-500">
          Entrega em:
          <input
            value={endereco}
            onChange={(e) => {
              setEndereco(e.target.value);
              localStorage.setItem("offfood-endereco", e.target.value);
            }}
            placeholder="Rua/Bairro em Porto Velho"
            className="w-[calc(100%-1.5rem)] bg-transparent text-sm font-bold text-neutral-900 outline-none"
          /><span aria-hidden className="text-marca">📍</span>
        </label>
      </header>

      <div id="busca" className="sticky top-0 z-10 -mx-4 flex gap-2 bg-white px-4 py-2">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pratos ou restaurantes"
          aria-label="Buscar pratos ou restaurantes"
          className="min-w-0 flex-1 rounded-full bg-neutral-100 px-5 py-3 outline-marca"
        />
        <button type="button" aria-pressed={soBalcao} onClick={() => setSoBalcao(!soBalcao)}
          className={`shrink-0 rounded-full border border-[#22C55E] px-3 text-xs font-bold ${soBalcao ? "bg-[#22C55E] text-neutral-900" : "bg-green-50 text-green-800"}`}>
          🏷️ Preço de Balcão
        </button>
      </div>

      <nav aria-label="Categorias" className="flex gap-3 overflow-x-auto pb-2">
        {SEGMENTOS.map((s) => (
          <button key={s.nome} type="button" aria-pressed={segmento === s.nome}
            onClick={() => setSegmento(segmento === s.nome ? "" : s.nome)}
            className="w-20 shrink-0 text-center text-xs font-medium">
            <span className={`mx-auto mb-1 grid size-16 place-items-center rounded-2xl text-3xl ${segmento === s.nome ? "bg-orange-100 ring-2 ring-marca" : "bg-amber-50"}`}>
              {s.icone}
            </span>
            {s.nome}
          </button>
        ))}
      </nav>

      <Carrossel />

      <h2 id="lojas" className="mt-4 text-lg font-bold">Lojas e Restaurantes</h2>
      {demo && <p className="mt-2 rounded-xl bg-amber-100 p-3 text-sm">Ainda não há lojas abertas. Abaixo há apenas exemplos, que não recebem pedidos.</p>}
      {erro && <p className="py-10 text-center">Não foi possível carregar as lojas. Tente novamente em instantes.</p>}
      {!erro && visiveis.length === 0 && <p className="py-10 text-center text-neutral-500">Nenhuma loja encontrada. Tente outra busca.</p>}

      <ul className="mt-2 space-y-2">
        {visiveis.map((l) => (
          <li key={l.id} className="relative flex items-center gap-3 rounded-2xl border border-neutral-100 p-3 shadow-sm">
            <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-neutral-100 text-3xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {l.logo_url ? <img src={l.logo_url} alt="" className="size-full object-cover" /> : icone(l.segmento)}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-bold">{l.nome}</h3>
              <p className="truncate text-sm text-neutral-500">
                <span className="font-semibold text-amber-600">★ {demo ? "Exemplo" : "Novo"}</span> · {l.segmento}
              </p>
              {!demo && (
                <p className="mt-1 text-sm text-neutral-500">
                  {l.tempo_estimado_min ? `${l.tempo_estimado_min} min · ` : ""}
                  {Number(l.taxa_entrega) > 0
                    ? `Entrega ${Number(l.taxa_entrega).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                    : <span className="font-semibold text-beneficio">Entrega Grátis</span>}
                </p>
              )}
              {l.balcao_completo && <SeloBalcao />}
            </div>
            <span aria-hidden className="text-xl text-neutral-300">›</span>
            {!demo && <Link href={`/loja/${l.id}`} aria-label={`Ver cardápio de ${l.nome}`} className="absolute inset-0" />}
          </li>
        ))}
      </ul>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-neutral-200 bg-white pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-xs sm:hidden">
        <Link href="/" className="font-bold text-marca">🏠<br />Início</Link>
        <a href="#busca" onClick={() => document.querySelector<HTMLInputElement>("#busca input")?.focus()}>🔍<br />Busca</a>
        <Link href="/pedidos">🧾<br />Pedidos</Link>
        <Link href="/lojista">👤<br />Lojista</Link>
      </nav>
      <Link href="/pedidos" className="mt-6 hidden text-sm underline sm:block">Meus pedidos</Link>
      <Link href="/lojista" className="mt-2 hidden text-sm underline sm:block">Sou lojista</Link>
    </>
  );
}
