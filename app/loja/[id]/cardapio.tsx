"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Opcional = { id: string; nome: string; preco: number };
export type Produto = { id: string; nome: string; descricao: string | null; preco: number; opcionais: Opcional[] };
type Item = { produto: Produto; opcionais: Opcional[]; quantidade: number };

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const unitario = (i: Item) => Number(i.produto.preco) + i.opcionais.reduce((s, o) => s + Number(o.preco), 0);
const campo = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 outline-orange-500";

type Props = { lojaId: string; produtos: Produto[]; taxa: number; tempo: number | null; pixOnline: boolean; entregadorProprio: boolean };
type Pix = { pedido: string; codigo: string; imagem: string };

export default function Cardapio({ lojaId, produtos, taxa, tempo, pixOnline, entregadorProprio }: Props) {
  const formas = [
    ...(entregadorProprio ? [["entrega", "Pagar na entrega (dinheiro ou maquininha)"]] : []),
    ...(pixOnline ? [["pix", "Pix Online"], ["cartao", "Cartão de Crédito Online"]] : []),
  ];
  const [forma, setForma] = useState(entregadorProprio ? "entrega" : "pix");
  const [pix, setPix] = useState<Pix>();
  const [situacao, setSituacao] = useState<{ pago: boolean; status: string }>();
  const [copiado, setCopiado] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [itens, setItens] = useState<Item[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState("");
  const subtotal = itens.reduce((s, i) => s + unitario(i) * i.quantidade, 0);
  const total = subtotal + taxa; // o valor cobrado é recalculado no banco

  // Acompanha o pagamento do Pix.
  useEffect(() => {
    if (!pix || situacao?.pago) return;
    const timer = setInterval(async () => {
      try {
        const r = await fetch(`/api/pedidos/pix?pedido=${pix.pedido}`, { cache: "no-store" });
        if (r.ok) setSituacao(await r.json());
      } catch {
        // tenta de novo no próximo ciclo
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [pix, situacao?.pago]);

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
    if (forma !== "entrega") {
      try {
        const r = await fetch("/api/pedidos/pix", {
          method: "POST",
          body: JSON.stringify({
            loja: lojaId,
            forma,
            itens: itens.map((i) => ({ produto_id: i.produto.id, quantidade: i.quantidade, opcionais: i.opcionais.map((o) => o.id) })),
            nome: f.get("nome"),
            whatsapp: String(f.get("whatsapp")).replace(/\D/g, ""),
            endereco: f.get("endereco"),
            email: f.get("email"),
          }),
        });
        const d = await r.json();
        if (r.ok && d.url) {
          window.location.assign(d.url); // checkout do Mercado Pago
          return;
        }
        if (r.ok) {
          setPix(d);
          setSituacao(undefined);
          setCopiado(false);
          setItens([]);
        } else setErro(d.erro);
      } catch {
        setErro("Não foi possível iniciar o pagamento. Tente novamente.");
      }
      setEnviando(false);
      return;
    }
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

      {pix && (
        <section role="status" className="mt-6 space-y-3 rounded-2xl border border-green-700 bg-white p-4 text-center">
          {situacao?.pago ? (
            <p className="font-semibold text-green-900">
              Pagamento recebido! Pedido <strong>{pix.pedido.slice(0, 8)}</strong>
              {situacao.status === "pendente" ? ". Aguarde a loja aceitar." : situacao.status === "cancelado" ? " foi recusado. Fale com a loja para receber o valor de volta." : " confirmado."}
            </p>
          ) : (
            <>
              <p className="font-semibold">Pague com Pix para confirmar o pedido {pix.pedido.slice(0, 8)}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:image/png;base64,${pix.imagem}`} alt="QR Code Pix" className="mx-auto w-56" />
              <textarea readOnly value={pix.codigo} aria-label="Pix copia e cola" rows={3} className={`${campo} break-all text-xs`} />
              <button type="button" onClick={() => navigator.clipboard.writeText(pix.codigo).then(() => setCopiado(true))} className="w-full rounded-full bg-green-700 py-3 font-bold text-white">
                {copiado ? "Código copiado" : "Copiar código Pix"}
              </button>
              <p className="text-sm text-neutral-500">O código vale por 1 hora. Mantenha esta página aberta até a confirmação.</p>
            </>
          )}
        </section>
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
          <dl className="mt-3 space-y-1 border-t border-neutral-200 pt-3 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{reais(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Taxa de entrega</dt><dd>{taxa > 0 ? reais(taxa) : "Grátis"}</dd></div>
            {tempo && <div className="flex justify-between"><dt>Tempo estimado</dt><dd>{tempo} min</dd></div>}
            <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{reais(total)}</dd></div>
          </dl>
          <form onSubmit={enviar} className="mt-3 space-y-3">
            <input name="nome" required minLength={2} placeholder="Seu nome" aria-label="Seu nome" className={campo} />
            <input name="whatsapp" required type="tel" minLength={10} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" className={campo} />
            <input name="endereco" required minLength={5} placeholder="Endereço completo e bairro" aria-label="Endereço completo e bairro" className={campo} />
            {formas.length > 0 ? (
              <fieldset className="space-y-2 text-sm">
                <legend className="font-semibold">Forma de pagamento</legend>
                {formas.map(([valor, texto]) => (
                  <label key={valor} className="flex items-center gap-2">
                    <input type="radio" name="forma" checked={forma === valor} onChange={() => setForma(valor)} className="size-5 accent-orange-600" />
                    {texto}
                  </label>
                ))}
              </fieldset>
            ) : (
              <p className="text-sm text-red-700">Esta loja não está recebendo pedidos agora.</p>
            )}
            {forma === "pix" && (
              <input name="email" type="email" required placeholder="Seu e-mail (exigido pelo Mercado Pago)" aria-label="Seu e-mail" className={campo} />
            )}
            <p className="text-sm text-neutral-500">
              {forma === "entrega" && "Pagamento na entrega. "}Seus dados são enviados à loja para atender este pedido.
            </p>
            {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
            <button disabled={enviando || formas.length === 0} className="w-full rounded-full bg-green-700 py-3 font-bold text-white disabled:opacity-60">
              {enviando ? "Enviando..." : `${forma === "cartao" ? "Pagar com cartão" : "Enviar pedido"} · ${reais(total)}`}
            </button>
          </form>
        </section>
      )}
    </>
  );
}
