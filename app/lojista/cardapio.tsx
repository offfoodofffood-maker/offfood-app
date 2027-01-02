"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import EnviarImagem from "../enviar-imagem";

type Opcional = { id: string; nome: string; preco: number; ativo: boolean };
type Produto = { id: string; nome: string; descricao: string | null; preco: number; ativo: boolean; imagem_url: string | null; preco_balcao: boolean; opcionais: Opcional[] };
type Tabela = "produtos" | "opcionais";

const campo = "w-full rounded-xl border border-neutral-200 bg-white px-3 py-2";

function Formulario({ inicial, comDescricao, rotulo, salvar }: {
  inicial?: { nome: string; preco: number; descricao?: string | null; imagem_url?: string | null; preco_balcao?: boolean };
  comDescricao?: boolean;
  rotulo: string;
  salvar: (v: Record<string, string | number | boolean | null>) => Promise<boolean>;
}) {
  const [versao, setVersao] = useState(0);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const valores: Record<string, string | number | boolean | null> = { nome: String(f.get("nome")).trim(), preco: Number(f.get("preco")) };
    if (comDescricao) {
      valores.descricao = String(f.get("descricao")).trim();
      valores.imagem_url = String(f.get("imagem_url") ?? "") || null;
      valores.preco_balcao = f.get("preco_balcao") === "on";
    }
    if ((await salvar(valores)) && !inicial) {
      form.reset();
      setVersao((v) => v + 1);
    }
  }
  return (
    <form onSubmit={enviar} className="mt-2 space-y-2">
      <input name="nome" required defaultValue={inicial?.nome} placeholder="Nome" aria-label="Nome" className={campo} />
      {comDescricao && <input name="descricao" defaultValue={inicial?.descricao ?? ""} placeholder="Descrição" aria-label="Descrição" className={campo} />}
      <input name="preco" type="number" min="0" step="0.01" required defaultValue={inicial?.preco} placeholder="Preço (R$)" aria-label="Preço" className={campo} />
      {comDescricao && <EnviarImagem key={versao} nome="imagem_url" rotulo="Escolher foto do prato" inicial={inicial?.imagem_url} />}
      {comDescricao && (
        <label className="flex gap-2 text-sm">
          <input type="checkbox" name="preco_balcao" defaultChecked={inicial?.preco_balcao ?? false} className="size-5 shrink-0 accent-green-600" />
          Manter Preço de Balcão (exibir selo verde &apos;Preço Original da Loja — Sem Taxa de App&apos;)
        </label>
      )}
      <button className="w-full rounded-full bg-orange-600 py-2 text-sm font-bold text-white">{rotulo}</button>
    </form>
  );
}

export default function Cardapio({ lojaId }: { lojaId: string }) {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const { data, error } = await createClient()
      .from("produtos")
      .select("id, nome, descricao, preco, ativo, imagem_url, preco_balcao, opcionais(id, nome, preco, ativo)")
      .eq("loja_id", lojaId)
      .order("nome");
    if (error) return setErro("Não foi possível carregar o cardápio.");
    setProdutos(data as unknown as Produto[]);
  }, [lojaId]);

  useEffect(() => { carregar(); }, [carregar]);

  async function concluir(operacao: PromiseLike<{ error: unknown }>) {
    const { error } = await operacao;
    setErro(error ? "Não foi possível salvar." : "");
    await carregar();
    return !error;
  }
  const db = (t: Tabela) => createClient().from(t);

  function acoes(t: Tabela, item: { id: string; nome: string; ativo: boolean }) {
    return (
      <div className="flex gap-4 text-sm">
        <button type="button" className="underline" onClick={() => concluir(db(t).update({ ativo: !item.ativo }).eq("id", item.id))}>
          {item.ativo ? "Pausar" : "Ativar"}
        </button>
        <button type="button" className="text-red-700 underline"
          onClick={() => window.confirm(`Excluir "${item.nome}"?`) && concluir(db(t).delete().eq("id", item.id))}>
          Excluir
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <h2 className="font-bold">Novo produto</h2>
        <Formulario comDescricao rotulo="Cadastrar produto" salvar={(v) => concluir(db("produtos").insert({ ...v, loja_id: lojaId }))} />
      </div>
      {produtos.map((p) => (
        <article key={p.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
          <h3 className="font-semibold">{p.nome} · R$ {Number(p.preco).toFixed(2).replace(".", ",")}{!p.ativo && " (pausado)"}</h3>
          {acoes("produtos", p)}
          <details className="mt-2">
            <summary className="text-sm">Editar produto e opcionais ({p.opcionais.length})</summary>
            <Formulario inicial={p} comDescricao rotulo="Salvar produto" salvar={(v) => concluir(db("produtos").update(v).eq("id", p.id))} />
            {p.opcionais.map((o) => (
              <div key={o.id} className="mt-4 border-t pt-2">
                <p className="text-sm font-medium">Opcional{!o.ativo && " (pausado)"}</p>
                <Formulario inicial={o} rotulo="Salvar opcional" salvar={(v) => concluir(db("opcionais").update(v).eq("id", o.id))} />
                {acoes("opcionais", o)}
              </div>
            ))}
            <p className="mt-4 border-t pt-2 text-sm font-medium">Novo opcional</p>
            <Formulario rotulo="Adicionar opcional" salvar={(v) => concluir(db("opcionais").insert({ ...v, produto_id: p.id }))} />
          </details>
        </article>
      ))}
    </section>
  );
}
