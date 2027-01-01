"use client";

import { useState } from "react";
import Link from "next/link";
import { SEGMENTOS } from "@/lib/segmentos";

export type Loja = {
  id: string;
  nome: string;
  segmento: string;
  bairro: string | null;
  produtos: string[];
};

const limpar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export default function Vitrine({ lojas, demo }: { lojas: Loja[]; demo: boolean }) {
  const [busca, setBusca] = useState("");
  const [segmento, setSegmento] = useState("");
  const termo = limpar(busca);

  const visiveis = lojas.filter(
    (l) =>
      (!segmento || limpar(l.segmento) === limpar(segmento)) &&
      (!termo || [l.nome, ...l.produtos].some((t) => limpar(t).includes(termo))),
  );

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 space-y-3 bg-neutral-50/95 px-4 py-3 backdrop-blur">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar loja ou produto"
          aria-label="Buscar loja ou produto"
          className="w-full rounded-full border border-neutral-200 bg-white px-5 py-3 shadow-sm outline-orange-500"
        />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ nome: "", icone: "✨" }, ...SEGMENTOS].map((s) => (
            <button
              key={s.nome}
              type="button"
              onClick={() => setSegmento(s.nome)}
              aria-pressed={segmento === s.nome}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium ${
                segmento === s.nome
                  ? "border-orange-600 bg-orange-600 text-white"
                  : "border-neutral-200 bg-white text-neutral-700"
              }`}
            >
              {s.icone} {s.nome || "Todos"}
            </button>
          ))}
        </div>
      </div>

      {demo && (
        <p className="mt-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-900">
          Ainda não há lojas abertas. Os cartões abaixo são apenas exemplos e não recebem pedidos.
        </p>
      )}

      {visiveis.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-4xl">🔍</p>
          <p className="mt-2 font-semibold">Nenhuma loja encontrada</p>
          <p className="text-sm text-neutral-500">Tente outra busca ou outro segmento.</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {visiveis.map((l) => (
            <li key={l.id} className="relative flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-orange-100 text-2xl">
                {SEGMENTOS.find((s) => limpar(s.nome) === limpar(l.segmento))?.icone ?? "🏪"}
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{l.nome}</h2>
                <p className="truncate text-sm text-neutral-500">
                  {[l.segmento, l.bairro].filter(Boolean).join(" · ")}
                </p>
                {demo && <span className="text-xs font-semibold text-amber-700">EXEMPLO</span>}
              </div>
              {!demo && <Link href={`/loja/${l.id}`} aria-label={`Ver cardápio de ${l.nome}`} className="absolute inset-0 rounded-2xl" />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
