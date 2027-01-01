"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import CamposLoja, { lerLoja } from "./campos-loja";

// Para quem já tem conta, mas ainda não tem loja.
export default function Cadastro({ indicacao }: { indicacao?: string }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const loja = lerLoja(new FormData(e.currentTarget));
    setEnviando(true);
    setErro("");
    const { error } = await createClient().rpc("cadastrar_loja", { ...loja, p_ref: indicacao ?? null });
    setEnviando(false);
    if (error) return setErro(error.code === "P0001" ? error.message : "Não foi possível cadastrar. Confira os dados.");
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <h2 className="text-xl font-bold">Cadastre sua loja</h2>
      {indicacao && <p className="text-sm text-green-800">Você chegou por indicação ({indicacao}).</p>}
      <CamposLoja />
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <button disabled={enviando} className="w-full rounded-full bg-orange-600 py-3 font-bold text-white disabled:opacity-60">
        {enviando ? "Enviando..." : "Cadastrar loja"}
      </button>
    </form>
  );
}
