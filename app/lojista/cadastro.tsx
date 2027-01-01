"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SEGMENTOS } from "@/lib/segmentos";

const campo = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 outline-orange-500";

export default function Cadastro({ indicacao }: { indicacao?: string }) {
  const router = useRouter();
  const [endereco, setEndereco] = useState("");
  const [bairro, setBairro] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function buscarCep(valor: string) {
    const cep = valor.replace(/\D/g, "");
    if (cep.length !== 8) return;
    try {
      const d = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
      if (d.logradouro) setEndereco(d.logradouro);
      if (d.bairro) setBairro(d.bairro);
    } catch {
      // Sem ViaCEP, o lojista preenche manualmente.
    }
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setErro("");
    const { error } = await createClient().rpc("cadastrar_loja", {
      p_nome: String(f.get("nome")).trim(),
      p_segmento: f.get("segmento"),
      p_whatsapp: String(f.get("whatsapp")).replace(/\D/g, ""),
      p_cep: String(f.get("cep")).replace(/\D/g, ""),
      p_endereco: `${endereco}, ${f.get("numero")}`,
      p_bairro: bairro,
      p_ref: indicacao ?? null,
    });
    setEnviando(false);
    if (error) return setErro(error.code === "P0001" ? error.message : "Não foi possível cadastrar. Confira os dados.");
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <h2 className="text-xl font-bold">Cadastre sua loja</h2>
      <p className="rounded-xl bg-orange-100 p-3 text-sm text-orange-900">
        <strong>Lojistas Fundadores</strong> (450 primeiras lojas): 6 meses sem mensalidade, créditos ilimitados nos
        2 primeiros meses e em dobro do 3º ao 6º. Contam a partir da aprovação.
      </p>
      {indicacao && <p className="text-sm text-green-800">Você chegou por indicação ({indicacao}).</p>}
      <input name="nome" required minLength={2} maxLength={80} placeholder="Nome da loja" aria-label="Nome da loja" className={campo} />
      <select name="segmento" required defaultValue="" aria-label="Segmento" className={campo}>
        <option value="" disabled>Escolha o segmento</option>
        {SEGMENTOS.map((s) => <option key={s.nome} value={s.nome}>{s.icone} {s.nome}</option>)}
      </select>
      <input name="whatsapp" type="tel" required minLength={10} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" className={campo} />
      <input name="cep" required inputMode="numeric" pattern="\d{5}-?\d{3}" placeholder="CEP" aria-label="CEP" onChange={(e) => buscarCep(e.target.value)} className={campo} />
      <input required value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua" aria-label="Rua" className={campo} />
      <input name="numero" required placeholder="Número" aria-label="Número" className={campo} />
      <input required value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro" aria-label="Bairro" className={campo} />
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <button disabled={enviando} className="w-full rounded-full bg-orange-600 py-3 font-bold text-white disabled:opacity-60">
        {enviando ? "Enviando..." : "Cadastrar loja"}
      </button>
    </form>
  );
}
