"use client";

import { useEffect, useState, type ReactNode } from "react";
import Pedidos from "./pedidos";
import Cardapio from "./cardapio";
import Cofre from "./cofre";
import Loja from "./loja";
import Topo from "./topo";
import Economia from "./economia";
import type { MinhaLoja } from "./painel";

const ABAS = [["Pedidos", "📋"], ["Cardápio", "🍴"], ["Créditos", "📊"], ["Configurações", "⚙️"]];

export default function Abas({ loja, children }: { loja: MinhaLoja; children: ReactNode }) {
  const [aba, setAba] = useState("Pedidos");
  // Volta do Mercado Pago direto para a aba de conexão.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("mp")) setAba("Configurações");
  }, []);
  return (
    <>
      <Topo loja={loja} />
      {loja.fundador && <Economia lojaId={loja.id} />}
      {/* Sempre montado para receber pedidos e tocar o alerta em qualquer aba */}
      <Pedidos loja={loja} visivel={aba === "Pedidos"} />
      <div className="mt-3 space-y-3">
        {aba === "Cardápio" && <Cardapio lojaId={loja.id} />}
        {aba === "Créditos" && <>{children}<Cofre lojaId={loja.id} /></>}
        {aba === "Configurações" && <Loja lojaId={loja.id} />}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-md justify-around border-t border-neutral-200 bg-white pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs">
        {ABAS.map(([a, icone]) => (
          <button key={a} type="button" onClick={() => setAba(a)} aria-pressed={aba === a} className={aba === a ? "font-bold text-marca" : "text-neutral-500"}>
            <span aria-hidden className="block text-xl">{icone}</span>{a}
          </button>
        ))}
      </nav>
    </>
  );
}
