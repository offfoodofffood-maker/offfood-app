"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Opcional = { id: string; nome: string; preco: number };
export type Produto = { id: string; nome: string; descricao: string | null; preco: number; opcionais: Opcional[] };
type Item = { produto: Produto; opcionais: Opcional[]; quantidade: number };

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const unitario = (i: Item) => Number(i.produto.preco) + i.opcionais.reduce((s, o) => s + Number(o.preco), 0);
const campo = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 outline-orange-500";

export default function Cardapio({ lojaId, produtos }: { lojaId: string; produtos: Produto[] }) {
  const [marcados, setMarcados] = useState<string[]>([]);
  const [itens, setItens] = useState<Item[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState("");
  const total = itens.reduce((s, i) => s + unitario(i) * i.quantidade, 0);

  function adicionar(produto: Produto) {
    const opcionais = produto.opcionais.filter((o) => marcados.includes(o.id));
    const chave = (i: Item) => [i.produto.id, ...i.opcionais.map((o) => o.id)].join();
    const novo = { produto, opcionais, quantidade: 1 };
    setItens((atual) =>
      atual.some((i) => chave(i) === chave(novo))
        ? atual.map((i) => (chave(i) === chave(novo) ? { ...i, quantidade: Math.min(i.quantidade + 1, 99) } : i))
        : [...atual, novo],
    );
    setMarcados((m) => m.filter((id) => !opcionais.some((o) => o.id === id)));
    setPedido("");
  }

  function mudar(indice: number, delta: number) {
    setItens((atual) =>
      atual
        .map((i, n) => (n === indice ? { ...i, quantidade: Math.min(i.quantidade + delta, 99) } : i))
        .filter((i) => i.quantidade > 0),
    );
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setErro("");
    const { data, error } = await createClient().rpc("criar_pedido_atomico", {
      p_loja: lojaId,
      p_itens: itens.map((i) => ({
        produto_id: i.produto.id,
        quantidade: i.quantidade,
        opcionais: i.opcionais.map((o) => o.id),
      })),
      p_nome: f.get("nome"),
      p_whatsapp: String(f.get("whatsapp")).replace(/\D/g, ""),
      p_endereco: f.get("endereco"),
      p_pagamento: "entrega",
    });
    setEnviando(false);
    if (error) return setErro(error.code === "P0001" ? error.message : "Não foi possível enviar. Tente novamente.");
    setPedido(String(data));
    setItens([]);
  }

  return (
    <>
      {produtos.length === 0 && <p className="py-16 text-center">Esta loja ainda não cadastrou produtos.</p>}
      <ul className="mt-4 space-y-3">
        {produtos.map((p) => (
          <li key={p.id} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold">{p.nome}</h2>
            {p.descricao && <p className="text-sm text-neutral-500">{p.descricao}</p>}
            <p className="font-medium text-orange-600">{reais(Number(p.preco))}</p>
            {p.opcionais.map((o) => (
              <label key={o.id} className="mt-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5 accent-orange-600"
                  checked={marcados.includes(o.id)}
                  onChange={(e) => setMarcados((m) => (e.target.checked ? [...m, o.id] : m.filter((x) => x !== o.id)))}
                />
                {o.nome} (+ {reais(Number(o.preco))})
              </label>
            ))}
            <button type="button" onClick={() => adicionar(p)} className="mt-3 w-full rounded-full bg-orange-600 py-2 font-semibold text-white">
              Adicionar
            </button>
          </li>
        ))}
      </ul>

      {itens.length > 0 && (
        <a href="#carrinho" className="sticky bottom-3 mt-4 block rounded-full bg-neutral-900 py-3 text-center font-semibold text-white">
          Ver carrinho · {reais(total)}
        </a>
      )}

      {pedido && (
        <p role="status" className="mt-6 rounded-xl bg-green-100 p-4 text-green-900">
          Pedido enviado! Código: <strong>{pedido.slice(0, 8)}</strong>. Aguarde a confirmação da loja.
        </p>
      )}

      {itens.length > 0 && (
        <section id="carrinho" className="mt-8">
          <h2 className="text-xl font-bold">Seu carrinho</h2>
          <ul className="divide-y divide-neutral-200">
            {itens.map((i, n) => (
              <li key={n} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{i.produto.nome}</p>
                  <p className="text-sm text-neutral-500">{i.opcionais.map((o) => o.nome).join(", ")}</p>
                  <p className="text-sm">{reais(unitario(i) * i.quantidade)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" aria-label="Diminuir" onClick={() => mudar(n, -1)} className="size-9 rounded-full border">−</button>
                  <span>{i.quantidade}</span>
                  <button type="button" aria-label="Aumentar" onClick={() => mudar(n, 1)} className="size-9 rounded-full border">+</button>
                </div>
              </li>
            ))}
          </ul>
          <form onSubmit={enviar} className="mt-3 space-y-3">
            <input name="nome" required minLength={2} placeholder="Seu nome" aria-label="Seu nome" className={campo} />
            <input name="whatsapp" required type="tel" minLength={10} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" className={campo} />
            <input name="endereco" required minLength={5} placeholder="Endereço completo e bairro" aria-label="Endereço completo e bairro" className={campo} />
            <p className="text-sm text-neutral-500">
              Pagamento na entrega. Seus dados são enviados à loja para atender este pedido.
            </p>
            {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
            <button disabled={enviando} className="w-full rounded-full bg-green-700 py-3 font-bold text-white disabled:opacity-60">
              {enviando ? "Enviando..." : `Enviar pedido · ${reais(total)}`}
            </button>
          </form>
        </section>
      )}
    </>
  );
}
