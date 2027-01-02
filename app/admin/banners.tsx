"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import EnviarImagem from "../enviar-imagem";

type Banner = {
  id: string; titulo: string; subtitulo: string | null; imagem_url: string | null; link_destino: string | null;
  cor_fundo: string; ativo: boolean; ordem: number; cliques: number;
};
const campo = "w-full rounded-xl border border-neutral-200 px-3 py-2";
const botao = "rounded-full border px-4 py-2 text-sm font-semibold";
const tabela = () => createClient().from("banners_publicidade");

export default function Banners() {
  const [lista, setLista] = useState<Banner[]>([]);
  const [editando, setEditando] = useState<Banner>();
  const [versao, setVersao] = useState(0); // reinicia o formulário
  const [msg, setMsg] = useState("");

  const carregar = useCallback(async () => {
    const { data, error } = await tabela().select("*").order("ordem");
    if (error) setMsg("Não foi possível carregar os banners.");
    else setLista(data as Banner[]);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  function editar(b?: Banner) {
    setEditando(b);
    setVersao((v) => v + 1);
  }

  async function executar(acao: PromiseLike<{ error: unknown }>, ok: string) {
    const { error } = await acao;
    setMsg(error ? "Não foi possível salvar. Confira os campos (links com https://)." : ok);
    await carregar();
    return !error;
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? "").trim() || null;
    const dados = {
      titulo: texto("titulo"), subtitulo: texto("subtitulo"), link_destino: texto("link"),
      imagem_url: f.get("semImagem") ? null : texto("imagem"), cor_fundo: String(f.get("cor")), ordem: Number(f.get("ordem")) || 0,
    };
    if (await executar(editando ? tabela().update(dados).eq("id", editando.id) : tabela().insert(dados), "Banner salvo.")) editar();
  }

  return (
    <section className="mx-auto max-w-2xl space-y-3 px-4 py-4">
      <h1 className="text-2xl font-black text-marca">Publicidade e Banners</h1>
      <form key={versao} onSubmit={salvar} className="space-y-2 rounded-2xl border border-neutral-200 p-4 text-sm">
        <h2 className="font-bold">{editando ? "Editar banner" : "Novo banner"}</h2>
        <input name="titulo" required maxLength={60} placeholder="Título" aria-label="Título" defaultValue={editando?.titulo} className={campo} />
        <input name="subtitulo" maxLength={100} placeholder="Subtítulo" aria-label="Subtítulo" defaultValue={editando?.subtitulo ?? ""} className={campo} />
        <input name="link" placeholder="Link (https://... ou /loja/código)" aria-label="Link de destino" defaultValue={editando?.link_destino ?? ""} className={campo} />
        <EnviarImagem nome="imagem" rotulo="Enviar imagem do banner" inicial={editando?.imagem_url} />
        {editando?.imagem_url && <label className="flex gap-2"><input type="checkbox" name="semImagem" /> Remover a imagem atual</label>}
        <div className="flex items-center gap-4">
          <label>Cor <input name="cor" type="color" defaultValue={editando?.cor_fundo ?? "#EA1D2C"} /></label>
          <label>Ordem <input name="ordem" type="number" defaultValue={editando?.ordem ?? 0} className="w-20 rounded-lg border px-2 py-1" /></label>
        </div>
        <div className="flex gap-2">
          <button className={`${botao} bg-marca text-white`}>Salvar</button>
          {editando && <button type="button" onClick={() => editar()} className={botao}>Cancelar</button>}
        </div>
      </form>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {lista.length === 0 && <p className="text-sm">Nenhum banner. A vitrine mostra o institucional.</p>}
      {lista.map((b) => (
        <article key={b.id} className="rounded-2xl border border-neutral-200 p-4 text-sm" style={{ borderLeft: `6px solid ${b.cor_fundo}` }}>
          <p className="font-bold">{b.titulo}</p>
          <p className="break-all text-neutral-500">{b.subtitulo} {b.link_destino}</p>
          <p>{b.ativo ? "Ativo" : "Pausado"} · ordem {b.ordem} · <strong>{b.cliques} clique(s)</strong></p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={botao} onClick={() => editar(b)}>Editar</button>
            <button type="button" className={botao} onClick={() => executar(tabela().update({ ativo: !b.ativo }).eq("id", b.id), b.ativo ? "Banner pausado." : "Banner ativado.")}>
              {b.ativo ? "Pausar" : "Ativar"}
            </button>
            <button type="button" className={`${botao} text-red-700`} onClick={() => {
              if (window.confirm(`Excluir "${b.titulo}" e o contador de cliques?`)) executar(tabela().delete().eq("id", b.id), "Banner excluído.");
            }}>Excluir</button>
          </div>
        </article>
      ))}
    </section>
  );
}
