"use client";

import { useEffect, useState } from "react";

export default function ContaMercadoPago() {
  const [conta, setConta] = useState<{ configurado: boolean; conectado: boolean }>();
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const resultado = new URLSearchParams(window.location.search).get("mp");
    if (resultado === "erro") setMsg("Não foi possível conectar. Tente novamente.");
    if (resultado === "ok") setMsg("Conta conectada.");
    fetch("/api/mercadopago/oauth/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setConta)
      .catch(() => setMsg("Não foi possível consultar sua conta Mercado Pago."));
  }, []);

  async function desconectar() {
    if (!window.confirm("Desconectar? Os clientes deixam de ver Pix e cartão, e pagamentos pendentes não serão confirmados.")) return;
    const r = await fetch("/api/mercadopago/oauth", { method: "DELETE" });
    if (!r.ok) return setMsg("Não foi possível desconectar.");
    setConta({ configurado: true, conectado: false });
    setMsg("Conta desconectada.");
  }

  return (
    <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <h2 className="font-bold">Receber online (Pix e cartão)</h2>
      <p className="text-sm text-neutral-500">
        O dinheiro vai direto para a sua conta Mercado Pago, sem comissão da OFFFOOD. A tarifa do Mercado Pago pode se aplicar, e para o Pix sua conta precisa ter uma chave cadastrada.
      </p>
      {conta && !conta.configurado && <p className="text-sm">Esta função ainda não está disponível.</p>}
      {conta?.configurado && !conta.conectado && (
        // Link comum: a rota redireciona para fora do site.
        <a href="/api/mercadopago/oauth" className="block w-full rounded-full bg-sky-600 py-2 text-center font-bold text-white">
          Conectar Mercado Pago
        </a>
      )}
      {conta?.conectado && (
        <>
          <p className="text-sm font-semibold text-green-800">Conta conectada. Pix e cartão online ativos.</p>
          <button type="button" onClick={desconectar} className="text-sm underline">Desconectar</button>
        </>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
