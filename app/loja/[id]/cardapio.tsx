"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ContaCliente, { useCliente } from "../../conta-cliente";
import SeloBalcao from "../../selo-balcao";

type Opcional = { id: string; nome: string; preco: number };
export type Produto = { id: string; nome: string; descricao: string | null; preco: number; imagem_url: string | null; preco_balcao: boolean; opcionais: Opcional[] };
type Item = { produto: Produto; opcionais: Opcional[]; quantidade: number; observacao: string };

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
  const { cliente, logado, recarregar } = useCliente();
  const [verConta, setVerConta] = useState(false);
  const naEntrega = forma === "entrega";
  const travado = naEntrega && (!cliente || cliente.bloqueado); // o banco repete a regra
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

  const [aberto, setAberto] = useState<Produto>();
  const [qtd, setQtd] = useState(1);
  const [obs, setObs] = useState("");
  const [geral, setGeral] = useState("");
  const [pronto, setPronto] = useState(false);
  const [endereco, setEndereco] = useState("");
  const [verSacola, setVerSacola] = useState(false);
  useEffect(() => setVerSacola(window.location.hash === "#carrinho"), []);
  const unidades = itens.reduce((s, i) => s + i.quantidade, 0);

  // Guarda a sacola enquanto a aba estiver aberta.
  useEffect(() => {
    try {
      setEndereco(localStorage.getItem("offfood-endereco") ?? "");
      setItens(JSON.parse(sessionStorage.getItem(`sacola-${lojaId}`) ?? "[]"));
    } catch {
      // sem armazenamento: a sacola começa vazia
    }
    setPronto(true);
  }, [lojaId]);
  useEffect(() => {
    if (!pronto) return;
    sessionStorage.setItem(`sacola-${lojaId}`, JSON.stringify(itens));
    if (itens.length) localStorage.setItem("offfood-sacola", lojaId);
  }, [itens, pronto, lojaId]);

  function abrir(p: Produto) {
    setAberto(p);
    setQtd(1);
    setObs("");
    setMarcados([]);
  }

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
    const chave = (i: Item) => [i.produto.id, i.observacao, ...i.opcionais.map((o) => o.id)].join();
    const novo = { produto, opcionais, quantidade: qtd, observacao: obs.trim() };
    setAberto(undefined);
    setItens((atual) =>
      atual.some((i) => chave(i) === chave(novo))
        ? atual.map((i) => (chave(i) === chave(novo) ? { ...i, quantidade: Math.min(i.quantidade + qtd, 99) } : i))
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
            observacao: geral,
            itens: itens.map((i) => ({ observacao: i.observacao, produto_id: i.produto.id, quantidade: i.quantidade, opcionais: i.opcionais.map((o) => o.id) })),
            nome: f.get("nome"),
            whatsapp: String(f.get("whatsapp")).replace(/\D/g, ""),
            endereco: f.get("endereco"),
            email: f.get("email"),
          }),
        });
        const d = await r.json();
        if (r.ok && d.pedido) localStorage.setItem("offfood-pedido", d.pedido);
        if (r.ok && d.url) {
          window.location.assign(d.url); // checkout do Mercado Pago
          return;
        }
        if (r.ok) {
          setPix(d);
          setVerSacola(false);
          setTimeout(() => document.querySelector("section[role=status]")?.scrollIntoView(), 100);
          setSituacao(undefined);
          setCopiado(false);
          setItens([]);
          setGeral("");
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
        observacao: i.observacao,
        quantidade: i.quantidade,
        opcionais: i.opcionais.map((o) => o.id),
      })),
      p_nome: f.get("nome"),
      p_whatsapp: String(f.get("whatsapp")).replace(/\D/g, ""),
      p_endereco: `${f.get("endereco")}, ${f.get("numero")} - ${f.get("bairro")}`,
      p_pagamento: "entrega",
      p_observacao: geral,
    });
    setEnviando(false);
    if (error) return setErro(error.code === "P0001" ? error.message : "Não foi possível enviar. Tente novamente.");
    setPedido(String(data));
    setVerSacola(false);
    setItens([]);
    setGeral("");
  }

  return (
    <>
      {produtos.length === 0 && <p className="py-16 text-center">Esta loja ainda não cadastrou produtos.</p>}
      <ul className="mt-4 divide-y divide-neutral-100">
        {produtos.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => abrir(p)} className="flex w-full items-center gap-4 py-4 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{p.nome}</span>
                <span className="line-clamp-2 text-sm text-neutral-500">{p.descricao}</span>
                <span className="mt-1 block font-bold">{reais(Number(p.preco))}</span>
                {p.preco_balcao && <SeloBalcao />}
              </span>
              <span aria-hidden className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-neutral-100 text-3xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imagem_url ? <img src={p.imagem_url} alt="" className="size-full object-cover" /> : "🍽️"}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {aberto && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setAberto(undefined)}>
          <div role="dialog" aria-modal="true" aria-label={aberto.nome} onClick={(e) => e.stopPropagation()} className="max-h-[85dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="flex justify-between gap-3">
              <h2 className="text-xl font-bold">{aberto.nome}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(undefined)} className="size-9 shrink-0 rounded-full bg-neutral-100">✕</button>
            </div>
            <p className="text-sm text-neutral-500">{aberto.descricao}</p>
            {aberto.opcionais.map((o) => (
              <label key={o.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-5 accent-orange-600" checked={marcados.includes(o.id)}
                  onChange={(e) => setMarcados((m) => (e.target.checked ? [...m, o.id] : m.filter((x) => x !== o.id)))} />
                {o.nome} (+ {reais(Number(o.preco))})
              </label>
            ))}
            <label className="block text-sm font-semibold">Alguma observação?
              <textarea value={obs} onChange={(e) => setObs(e.target.value)} maxLength={200} rows={3} placeholder="Ex: tirar cebola, ponto da carne, alergia..." className={`${campo} mt-1 font-normal`} />
              <span className="text-xs font-normal text-neutral-500">Em caso de alergia grave, confirme também com a loja.</span>
            </label>
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Diminuir" onClick={() => setQtd(Math.max(1, qtd - 1))} className="size-10 rounded-full border">−</button>
              <span>{qtd}</span>
              <button type="button" aria-label="Aumentar" onClick={() => setQtd(Math.min(99, qtd + 1))} className="size-10 rounded-full border">+</button>
              <button type="button" onClick={() => adicionar(aberto)} className="flex-1 rounded-full bg-marca py-3 font-bold text-white">
                Adicionar • {reais((Number(aberto.preco) + aberto.opcionais.filter((o) => marcados.includes(o.id)).reduce((s, o) => s + Number(o.preco), 0)) * qtd)}
              </button>
            </div>
          </div>
        </div>
      )}

      {itens.length > 0 && (
        <button type="button" onClick={() => setVerSacola(true)} className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] mt-4 block w-full rounded-full bg-marca py-3 text-center font-bold text-white shadow-lg">
          Ver sacola ({unidades} {unidades === 1 ? "item" : "itens"}) • {reais(total)}
        </button>
      )}

      {pedido && (
        <p role="status" className="mt-6 rounded-xl bg-green-100 p-4 text-green-900">
          Pedido enviado! Código: <strong>{pedido.slice(0, 8)}</strong>. Aguarde a confirmação da loja.{" "}
          <Link href="/pedidos" className="font-bold underline">Acompanhar pedido</Link>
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

      {verSacola && itens.length > 0 && (
        <section id="carrinho" className="fixed inset-0 z-30 mx-auto flex max-w-md flex-col gap-3 overflow-y-auto bg-white px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="-order-2 flex shrink-0 items-center">
            <button type="button" aria-label="Voltar ao cardápio" onClick={() => setVerSacola(false)} className="size-10 text-2xl">‹</button>
            <h2 className="flex-1 pr-10 text-center text-lg font-bold">Sacola - OffFood</h2>
          </div>
          <ul className="shrink-0 divide-y divide-neutral-200">
            {itens.map((i, n) => (
              <li key={n} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{i.quantidade}x {i.produto.nome}</p>
                  <p className="text-sm text-neutral-500">{i.opcionais.map((o) => o.nome).join(", ")}</p>
                  <label className="mt-1 block text-xs font-semibold text-neutral-600">Observação (toque para editar)
                    <textarea value={i.observacao} maxLength={200} rows={2} placeholder="Ex: tirar cebola, alergia..."
                      onChange={(e) => setItens((atual) => atual.map((x, m) => (m === n ? { ...x, observacao: e.target.value } : x)))}
                      className={`mt-1 w-full rounded-lg border px-2 py-1 text-sm font-normal ${i.observacao ? "border-amber-400 bg-amber-50" : "border-neutral-200"}`} />
                  </label>
                </div>
                <div className="text-right">
                  <p className="font-bold">{reais(unitario(i) * i.quantidade)}</p>
                  <button type="button" aria-label="Diminuir" onClick={() => mudar(n, -1)} className="size-8 rounded-full border">−</button>{" "}
                  <button type="button" aria-label="Aumentar" onClick={() => mudar(n, 1)} className="size-8 rounded-full border">+</button>
                </div>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-neutral-200 pt-3 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{reais(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Taxa de entrega</dt><dd className={taxa > 0 ? "" : "font-semibold text-beneficio"}>{taxa > 0 ? reais(taxa) : "R$ 0,00 (Grátis)"}</dd></div>
            {tempo && <div className="flex justify-between"><dt>Tempo estimado</dt><dd>{tempo} min</dd></div>}
            <div className="flex justify-between text-base font-bold"><dt>Total a pagar</dt><dd>{reais(total)}</dd></div>
          </dl>
          <form onSubmit={enviar} className="contents">
            <input key={`n-${cliente?.nome}`} defaultValue={cliente?.nome} name="nome" required minLength={2} placeholder="Seu nome" aria-label="Seu nome" className={campo} />
            <input key={`w-${cliente?.whatsapp}`} defaultValue={cliente?.whatsapp} name="whatsapp" required type="tel" minLength={10} placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" className={campo} />
            <div className="-order-1 space-y-2">
              <label className="flex items-center gap-3 rounded-2xl border border-neutral-200 p-3 text-xs">
                <span aria-hidden className="text-2xl text-marca">📍</span>
                <span className="flex-1">Entregar em:
                  <input key={endereco} defaultValue={endereco} name="endereco" required minLength={5} placeholder={naEntrega ? "Rua ou avenida" : "Rua, número e bairro"} className="w-full text-sm font-bold outline-none" />
                </span>
              </label>
              {naEntrega && (
                <div className="flex gap-2">
                  <input name="numero" required placeholder="Número" aria-label="Número" className={`${campo} max-w-28`} />
                  <input name="bairro" required minLength={2} placeholder="Bairro" aria-label="Bairro" className={campo} />
                </div>
              )}
            </div>
            <label className="block text-sm font-semibold">Observação geral do pedido
              <textarea value={geral} onChange={(e) => setGeral(e.target.value)} maxLength={300} rows={2} placeholder="Ex: tocar campainha, troco para R$ 100" className={`${campo} mt-1 font-normal`} />
            </label>
            <div className="rounded-2xl border border-beneficio bg-green-50 p-3 text-sm">
              <strong>💳 Pagamento Direto ao Estabelecimento</strong>
              <p>Sem intermediários{forma !== "entrega" && " • processado pelo Mercado Pago"}</p>
            </div>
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
            {naEntrega && cliente === null && (
              <button type="button" onClick={() => setVerConta(true)} className="w-full shrink-0 rounded-2xl border border-marca py-3 font-bold text-marca">
                Entrar ou criar conta (CPF) para pagar na entrega
              </button>
            )}
            {naEntrega && cliente && (
              <p role="status" className={`text-sm ${cliente.bloqueado ? "text-red-700" : "text-neutral-500"}`}>
                {cliente.bloqueado ? "Pagamento na entrega bloqueado para esta conta por trote confirmado." : `Conta verificada: CPF com final ${cliente.cpf_final}.`}
              </p>
            )}
            {forma === "pix" && (
              <input name="email" type="email" required placeholder="Seu e-mail (exigido pelo Mercado Pago)" aria-label="Seu e-mail" className={campo} />
            )}
            <p className="text-sm text-neutral-500">
              {forma === "entrega" && "Pagamento na entrega. "}Seus dados são enviados à loja para atender este pedido.
            </p>
            {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
            <button disabled={enviando || travado || formas.length === 0} className="w-full shrink-0 rounded-2xl bg-marca py-4 font-bold text-white disabled:opacity-60">
              {enviando ? "Enviando..." : `Confirmar e Enviar Pedido (${reais(total)})`}
            </button>
          </form>
          {verConta && (
            <div role="dialog" aria-modal="true" aria-label="Conta de cliente" className="fixed inset-0 z-40 overflow-y-auto bg-white px-4 py-6">
              <div className="mx-auto max-w-md space-y-3">
                <button type="button" onClick={() => setVerConta(false)} className="text-sm underline">← Voltar à sacola</button>
                <h2 className="text-xl font-bold">Conta de cliente</h2>
                <ContaCliente logado={logado} aoEntrar={async () => { await recarregar(); setVerConta(false); }} />
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
}
