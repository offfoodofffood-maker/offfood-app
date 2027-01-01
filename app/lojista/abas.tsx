"use client";

import { useEffect, useState, type ReactNode } from "react";
import Pedidos from "./pedidos";
import Cardapio from "./cardapio";
import Cofre from "./cofre";
import Loja from "./loja";

const ABAS = ["Início", "Pedidos", "Cardápio", "Cofre", "Entrega e créditos"];

export default function Abas({ lojaId, children }: { lojaId: string; children: ReactNode }) {
  const [aba, setAba] = useState("Início");
  const [novos, setNovos] = useState(0);
  // Volta do Mercado Pago direto para a aba de conexão.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("mp")) setAba("Entrega e créditos");
  }, []);
  return (
    <>
      <nav className="mb-4 flex gap-2 overflow-x-auto">
        {ABAS.map((a) => (
          <button key={a} type="button" onClick={() => setAba(a)} aria-pressed={aba === a}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${aba === a ? "border-orange-600 bg-orange-600 text-white" : "bg-white"}`}>
            {a}{a === "Pedidos" && novos > 0 ? ` (${novos})` : ""}
          </button>
        ))}
      </nav>
      {aba === "Início" && children}
      {/* Sempre montado para receber pedidos em qualquer aba */}
      <div hidden={aba !== "Pedidos"}><Pedidos lojaId={lojaId} aoContar={setNovos} /></div>
      {aba === "Cardápio" && <Cardapio lojaId={lojaId} />}
      {aba === "Cofre" && <Cofre lojaId={lojaId} />}
      {aba === "Entrega e créditos" && <Loja lojaId={lojaId} />}
    </>
  );
}
