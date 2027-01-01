"use client";

import { useState } from "react";
import { SEGMENTOS } from "@/lib/segmentos";

export const campo = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 outline-orange-500";

export function lerLoja(f: FormData) {
  const texto = (n: string) => String(f.get(n)).trim();
  return {
    p_nome: texto("nome"),
    p_segmento: texto("segmento"),
    p_whatsapp: texto("whatsapp").replace(/\D/g, ""),
    p_cep: texto("cep").replace(/\D/g, ""),
    p_endereco: `${texto("rua")}, ${texto("numero")}`,
    p_bairro: texto("bairro"),
  };
}

export default function CamposLoja() {
  const [rua, setRua] = useState("");
  const [bairro, setBairro] = useState("");

  async function buscarCep(valor: string) {
    const cep = valor.replace(/\D/g, "");
    if (cep.length !== 8) return;
    try {
      const d = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
      if (d.logradouro) setRua(d.logradouro);
      if (d.bairro) setBairro(d.bairro);
    } catch {
      // Sem ViaCEP, o lojista preenche manualmente.
    }
  }

  return (
    <>
      <p className="rounded-xl bg-orange-100 p-3 text-sm text-orange-900">
        <strong>Lojistas Fundadores</strong> (450 primeiras lojas): 6 meses sem mensalidade, créditos ilimitados nos
        2 primeiros meses e em dobro do 3º ao 6º. Contam a partir da aprovação.
      </p>
      <input name="nome" required minLength={2} maxLength={80} placeholder="Nome da loja" aria-label="Nome da loja" className={campo} />
      <select name="segmento" required defaultValue="" aria-label="Segmento" className={campo}>
        <option value="" disabled>Escolha o segmento</option>
        {SEGMENTOS.map((s) => <option key={s.nome} value={s.nome}>{s.icone} {s.nome}</option>)}
      </select>
      <input name="whatsapp" type="tel" required minLength={10} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" className={campo} />
      <input name="cep" required inputMode="numeric" pattern="\d{5}-?\d{3}" placeholder="CEP" aria-label="CEP" onChange={(e) => buscarCep(e.target.value)} className={campo} />
      <input name="rua" required value={rua} onChange={(e) => setRua(e.target.value)} placeholder="Rua" aria-label="Rua" className={campo} />
      <input name="numero" required placeholder="Número" aria-label="Número" className={campo} />
      <input name="bairro" required value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro" aria-label="Bairro" className={campo} />
    </>
  );
}
