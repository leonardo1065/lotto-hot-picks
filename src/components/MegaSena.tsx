import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { buscarConcursoMegaSena, buscarConcursosMegaSena, type ConcursoMegaSena } from "@/lib/megasena.functions";
import { listarCartoesMega, salvarCartoesMega, removerCartaoMega } from "@/lib/cartoes.functions";
import { gerarCartoesMega, tamanhoParaGerar } from "@/lib/gerar-mega";

const TODAS = Array.from({ length: 60 }, (_, i) => i + 1);
const JANELAS = [10, 20, 30, 40, 60, 100];
const TAMANHOS = Array.from({ length: 15 }, (_, i) => i + 6);
const fmt = new Intl.NumberFormat("pt-BR");
function faixaAcertos(acertos: number): string {
  return ({ 3: "Terno", 4: "Quadra", 5: "Quina", 6: "Sena" } as Record<number, string>)[acertos] ?? "Abaixo de terno";
}
function combinacao(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (n - i + 1) / i;
  return r;
}
function chance(tamanho: number, minimo: number): string {
  let casos = 0;
  for (let acertos = minimo; acertos <= Math.min(6, tamanho); acertos++) {
    casos += combinacao(tamanho, acertos) * combinacao(60 - tamanho, 6 - acertos);
  }
  return casos ? "1 em " + fmt.format(Math.round(combinacao(60, 6) / casos)) : "—";
}

export function MegaSena({ onVoltar }: { onVoltar: () => void }) {
  const buscar = useServerFn(buscarConcursosMegaSena);
  const buscarConferencia = useServerFn(buscarConcursoMegaSena);
  const salvar = useServerFn(salvarCartoesMega);
  const remover = useServerFn(removerCartaoMega);
  const queryClient = useQueryClient();
  const [quantidade, setQuantidade] = useState(20);
  const [fixas, setFixas] = useState<number[]>([]);
  const [tamanho, setTamanho] = useState(6);
  const [quantidadeCartoes, setQuantidadeCartoes] = useState(3);
  const [cartoes, setCartoes] = useState<number[][]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvosNestaGeracao, setSalvosNestaGeracao] = useState<string[]>([]);
  const [numeroConcurso, setNumeroConcurso] = useState("");
  const [concursoAlvo, setConcursoAlvo] = useState<number | null | undefined>(undefined);
  const [erroNumero, setErroNumero] = useState<string | null>(null);
  const { data: resultadoConferencia, isFetching: buscandoConferencia, isError: erroConferencia } = useQuery({
    queryKey: ["mega-conferencia", concursoAlvo],
    queryFn: () => buscarConferencia({ data: { numero: concursoAlvo ?? null } }),
    enabled: concursoAlvo !== undefined,
    retry: false,
  });
  const conferirConcurso = (numero: number | null) => {
    if (numero !== null && (!Number.isInteger(numero) || numero < 1)) {
      setErroNumero("Informe um número de concurso válido.");
      return;
    }
    setErroNumero(null);
    if (concursoAlvo === numero) void queryClient.invalidateQueries({ queryKey: ["mega-conferencia", numero] });
    else setConcursoAlvo(numero);
  };
  const acertosConcurso = (jogo: number[]) => {
    if (!resultadoConferencia || erroConferencia || buscandoConferencia) return null;
    const acertos = jogo.filter((n) => resultadoConferencia.dezenas.includes(n)).length;
    return `${acertos} acerto(s) · ${faixaAcertos(acertos)}`;
  };
  const dezenaAcertada = (n: number) => concursoAlvo !== undefined && !erroConferencia &&
    !buscandoConferencia && !!resultadoConferencia?.dezenas.includes(n);
  const classeDezena = (n: number) => "ball-base size-9 border text-sm " + (dezenaAcertada(n)
    ? "border-emerald-300 bg-emerald-500 text-slate-950 ring-2 ring-emerald-300 font-bold"
    : concursoAlvo !== undefined && resultadoConferencia && !erroConferencia && !buscandoConferencia
      ? "border-border bg-secondary text-muted-foreground"
      : "border-accent bg-accent text-accent-foreground");
  const { data: guardados = [], isError: erroGuardados } = useQuery({
    queryKey: ["cartoes-mega"], queryFn: () => listarCartoesMega(),
  });
  const { data: concursos = [], isFetching, isError, dataUpdatedAt, refetch } = useQuery<ConcursoMegaSena[]>({
    queryKey: ["megasena", quantidade],
    queryFn: () => buscar({ data: { quantidade } }),
    refetchOnWindowFocus: true,
    refetchInterval: 60 * 60 * 1000,
    staleTime: 0,
  });
  const frequencias = useMemo(() => {
    const mapa = new Map(TODAS.map((n) => [n, 0]));
    concursos.forEach((c) => c.dezenas.forEach((n) => mapa.set(n, (mapa.get(n) ?? 0) + 1)));
    return mapa;
  }, [concursos]);
  const ranking = useMemo(() => [...TODAS].sort((a, b) => (frequencias.get(b) ?? 0) - (frequencias.get(a) ?? 0) || a - b), [frequencias]);
  const sugestao = ranking.slice(0, 6);
  const tamanhoGeracao = tamanhoParaGerar(tamanho);
  const toggle = (n: number) => {
    const novas = fixas.includes(n) ? fixas.filter((x) => x !== n) : [...fixas, n].sort((a, b) => a - b);
    setFixas(novas);
    setErro(null);
  };

  const limparDezenas = () => {
    setFixas([]);
    setErro(null);
    setAviso(null);
  };

  const gerar = () => {
    if (!fixas.length) { setErro("Selecione ao menos uma dezena fixa."); return; }
    const tamanhoEfetivo = tamanhoGeracao;
    setAviso(null);
    setErro(null);
    setSalvosNestaGeracao([]);
    const novos = gerarCartoesMega(fixas, tamanhoEfetivo, quantidadeCartoes);
    setCartoes(novos);
    if (novos.length < quantidadeCartoes) setErro("Só foi possível formar " + novos.length + " combinações diferentes com as dezenas fixas.");
  };

  const guardar = async (jogos: number[][]) => {
    if (!jogos.length || salvando) return;
    setSalvando(true); setErro(null); setAviso(null);
    try {
      await salvar({ data: { jogos } });
      setSalvosNestaGeracao((anteriores) => [...anteriores, ...jogos.map((j) => j.join(","))]);
      setAviso("Cartões guardados na nuvem.");
      await queryClient.invalidateQueries({ queryKey: ["cartoes-mega"] });
    } catch { setErro("Não foi possível guardar os cartões. Tente novamente."); }
    finally { setSalvando(false); }
  };

  const excluir = async (id: string) => {
    if (!window.confirm("Excluir este cartão salvo?")) return;
    setErro(null); setAviso(null);
    try {
      await remover({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["cartoes-mega"] });
      setAviso("Cartão excluído.");
    } catch { setErro("Não foi possível excluir o cartão."); }
  };

  const conferir = (jogo: number[]) => {
    const pontos = concursos.map((c) => jogo.filter((n) => c.dezenas.includes(n)).length);
    return { melhor: Math.max(0, ...pontos), premiados: pontos.filter((n) => n >= 4).length };
  };

  const analise = useMemo(() => {
    if (!cartoes.length || !concursos.length) return null;
    const linhas = cartoes.map((jogo, i) => {
      const pontos = concursos.map((c) => jogo.filter((n) => c.dezenas.includes(n)).length);
      return { indice: i + 1, jogo, melhor: Math.max(...pontos), media: pontos.reduce((a, b) => a + b, 0) / pontos.length };
    });
    return { melhor: Math.max(...linhas.map((l) => l.melhor)), media: linhas.reduce((a, l) => a + l.media, 0) / linhas.length, linhas };
  }, [cartoes, concursos]);

  return <div className="min-h-screen bg-background pb-20 text-foreground"><main className="mx-auto w-full max-w-5xl px-5 py-8">
    <header className="mb-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-display text-sm tracking-[0.35em] text-accent">MEGA-SENA · CAIXA</p><h1 className="mt-3 font-display text-5xl leading-none tracking-wide sm:text-6xl">Gerador Mega-Sena</h1></div><button onClick={onVoltar} className="rounded-full border border-border px-4 py-2 text-sm text-muted-foreground hover:border-primary hover:text-foreground">Voltar à Lotofácil</button></div><p className="mt-3 max-w-2xl text-sm text-muted-foreground">Analise concursos oficiais, escolha dezenas fixas e gere apostas de 6 a 20 dezenas. Frequências históricas descrevem resultados passados e não preveem sorteios futuros.</p></header>
    <section className="rounded-2xl border border-border bg-card p-5 shadow-panel">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="font-display text-2xl tracking-wide">Histórico e estatísticas</h2><p className="mt-1 text-xs text-muted-foreground">{isFetching ? "Consultando a Caixa..." : concursos.length + " concursos carregados" + (dataUpdatedAt ? " · atualizado " + new Date(dataUpdatedAt).toLocaleTimeString("pt-BR") : "")}</p></div><div className="flex items-center gap-2"><label htmlFor="mega-janela" className="text-xs text-muted-foreground">Concursos</label><select id="mega-janela" value={quantidade} onChange={(e) => setQuantidade(Number(e.target.value))} className="rounded-xl border border-border bg-secondary px-3 py-2 text-foreground">{JANELAS.map((n) => <option key={n} value={n}>Últimos {n}</option>)}</select><button onClick={() => void refetch()} className="rounded-full border border-border px-3 py-2 text-xs hover:border-primary">Atualizar</button></div></div>
      {isError && <p role="alert" className="mt-3 text-sm text-destructive">Não foi possível consultar os resultados oficiais da Caixa.</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Concursos analisados</p><p className="mt-1 font-display text-2xl">{concursos.length}</p></div><div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Último concurso</p><p className="mt-1 font-display text-2xl">{concursos[0]?.concurso ?? "—"}</p></div><div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Data do sorteio</p><p className="mt-1 font-display text-lg">{concursos[0]?.data ?? "—"}</p></div><div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Maior frequência</p><p className="mt-1 font-display text-2xl">{Math.max(0, ...frequencias.values())} <span className="text-sm">vezes</span></p></div></div>
      <h3 className="mt-6 font-display text-xl tracking-wide">Frequência das dezenas 01–60</h3><div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10 md:grid-cols-12">{TODAS.map((n) => <div key={n} title={(frequencias.get(n) ?? 0) + " aparições"} className="rounded-lg border border-border bg-secondary/60 p-2 text-center"><span className="font-display text-lg">{String(n).padStart(2, "0")}</span><span className="block text-[10px] text-muted-foreground">{frequencias.get(n) ?? 0}</span></div>)}</div>
      <h3 className="mt-6 font-display text-xl tracking-wide">Concursos recentes</h3><div className="mt-3 space-y-2">{concursos.slice(0, 5).map((c) => <div key={c.concurso} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"><span className="text-xs text-muted-foreground">#{c.concurso} · {c.data}</span><div className="flex gap-1.5">{[...c.dezenas].sort((a, b) => a - b).map((n) => <span key={n} className="ball-base size-8 border border-accent bg-accent text-sm text-accent-foreground">{String(n).padStart(2, "0")}</span>)}</div></div>)}</div>
    </section>
    <section className="mt-6 rounded-2xl border border-accent/50 bg-card p-5 shadow-panel"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-2xl tracking-wide">Montar apostas</h2><p className="mt-1 text-sm text-muted-foreground">Marque dezenas fixas manualmente ou use as seis mais frequentes na janela selecionada.</p></div><button onClick={() => { setFixas(sugestao); setErro(null); }} disabled={!concursos.length} className="rounded-full border border-accent px-4 py-2 text-sm text-accent hover:bg-accent hover:text-accent-foreground disabled:opacity-50">Sugerir melhores 6</button></div>
      <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-10 md:grid-cols-12">{TODAS.map((n) => { const active = fixas.includes(n); return <button key={n} type="button" aria-pressed={active} onClick={() => toggle(n)} className={"ball-base size-10 border text-base transition " + (active ? "border-accent bg-accent text-accent-foreground" : "border-border bg-secondary text-foreground hover:border-accent")}>{String(n).padStart(2, "0")}</button>; })}</div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{fixas.length} dezena(s) fixa(s). As demais são escolhidas entre 01 e 60.</span>
        <button type="button" onClick={limparDezenas} className="rounded-full border border-accent px-4 py-2 text-sm text-accent">Limpar dezenas</button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Dezenas por cartão<select value={tamanhoGeracao} onChange={(e) => setTamanho(Number(e.target.value))} className="mt-1 block w-full rounded-xl border border-border bg-secondary px-3 py-2">{TAMANHOS.map((n) => <option key={n} value={n}>{n} dezenas</option>)}</select></label>
        <label className="text-sm">Quantidade de cartões<select value={quantidadeCartoes} onChange={(e) => setQuantidadeCartoes(Number(e.target.value))} className="mt-1 block w-full rounded-xl border border-border bg-secondary px-3 py-2">{Array.from({ length: 100 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "cartão" : "cartões"}</option>)}</select></label>
        <div className="flex items-end"><button onClick={gerar} className="w-full rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground">Gerar cartões</button></div>
      </div>
      {fixas.length >= 6 && tamanhoGeracao === 6 && quantidadeCartoes > 1 && <p className="mt-2 text-sm text-accent" role="status">
        {fixas.length > 6 ? "Cada cartão sorteia 6 dezenas entre as escolhidas." : fixas.length === 6 ? "Cada cartão troca uma das 6 escolhidas por uma dezena disponível." : "As dezenas escolhidas são completadas com as demais disponíveis."}
      </p>}
      {erro && <p role="alert" className="mt-3 text-sm text-destructive">{erro}</p>}
      {aviso && <p role="status" className="mt-3 text-sm text-accent">{aviso}</p>}
      {!!cartoes.length && <div className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl tracking-wide">{cartoes.length} cartões gerados</h3>
          <button disabled={salvando || cartoes.every((j) => salvosNestaGeracao.includes(j.join(",")))}
            onClick={() => void guardar(cartoes.filter((j) => !salvosNestaGeracao.includes(j.join(","))))}
            className="rounded-full border border-accent px-4 py-2 text-sm text-accent disabled:opacity-50">Guardar cartões</button>
          <button type="button" onClick={() => { setCartoes([]); setSalvosNestaGeracao([]); setAviso(null); setErro(null); }} className="rounded-full border border-destructive px-4 py-2 text-sm text-destructive">Excluir cartões gerados</button>
        </div>
        {cartoes.map((jogo, i) => {
          const salvo = salvosNestaGeracao.includes(jogo.join(","));
          const historico = conferir(jogo);
          return <div key={jogo.join("-")} className="rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-xs text-muted-foreground">Cartão {i + 1}</span>
              {jogo.map((n) => <span key={n} className={classeDezena(n)} title={dezenaAcertada(n) ? "Dezena acertada" : undefined}>{String(n).padStart(2, "0")}</span>)}
              <button disabled={salvando || salvo} onClick={() => void guardar([jogo])} className="rounded-full border border-border px-3 py-1 text-xs disabled:opacity-50">{salvo ? "Guardado" : "Guardar"}</button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Chance por sorteio · Quadra ou mais: {chance(jogo.length, 4)} · Quina ou mais: {chance(jogo.length, 5)} · Sena: {chance(jogo.length, 6)}</p>
            {acertosConcurso(jogo) && <p className="mt-2 font-semibold text-accent">{acertosConcurso(jogo)}</p>}
            {!!concursos.length && <p className="mt-1 text-xs text-muted-foreground">Melhor resultado histórico: {historico.melhor} acertos · {historico.premiados} concurso(s) com 4+ acertos.</p>}
          </div>;
        })}
      </div>}
    </section>
    <section className="mt-6 rounded-2xl border border-accent/60 bg-card p-5 shadow-panel">
      <h2 className="font-display text-2xl tracking-wide">Conferir concurso da Mega-Sena</h2>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!numeroConcurso.trim()) { setErroNumero("Digite o número do concurso."); return; }
        conferirConcurso(Number(numeroConcurso));
      }}>
        <label className="text-sm">Número do concurso
          <input inputMode="numeric" value={numeroConcurso} onChange={(e) => setNumeroConcurso(e.target.value.replace(/\D/g, ""))}
            placeholder="Ex.: 2800" className="mt-1 block w-40 rounded-xl border border-border bg-secondary px-3 py-2" />
        </label>
        <button type="submit" className="rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground">Conferir concurso</button>
        <button type="button" onClick={() => { setNumeroConcurso(""); conferirConcurso(null); }} className="rounded-xl border border-border px-4 py-2">Último concurso</button>
      </form>
      {erroNumero && <p role="alert" className="mt-2 text-sm text-destructive">{erroNumero}</p>}
      {buscandoConferencia && concursoAlvo !== undefined && <p className="mt-2 text-sm">Consultando concurso...</p>}
      {erroConferencia && concursoAlvo !== undefined && <p role="alert" className="mt-2 text-sm text-destructive">Não foi possível consultar o concurso informado.</p>}
      {resultadoConferencia && concursoAlvo !== undefined && !erroConferencia && !buscandoConferencia && <div className="mt-3">
        <p className="text-sm">Concurso {resultadoConferencia.concurso} · {resultadoConferencia.data}</p>
        <div className="mt-2 flex flex-wrap gap-2">{resultadoConferencia.dezenas.map((n) => <span key={n} className="ball-base size-9 border border-accent bg-accent text-accent-foreground">{String(n).padStart(2, "0")}</span>)}</div>
      </div>}
    </section>
    <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-panel">
      <h2 className="font-display text-2xl tracking-wide">Cartões guardados da Mega-Sena</h2>
      {erroGuardados && <p role="alert" className="mt-2 text-sm text-destructive">Não foi possível carregar os cartões guardados.</p>}
      {!erroGuardados && !guardados.length && <p className="mt-2 text-sm text-muted-foreground">Nenhum cartão guardado.</p>}
      {guardados.map((cartao) => {
        const historico = conferir(cartao.jogo);
        return <div key={cartao.id} className="mt-3 rounded-xl border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Guardado em {new Date(cartao.criadoEm).toLocaleString("pt-BR")}</span>
            <button onClick={() => void excluir(cartao.id)} className="rounded-full border border-destructive px-3 py-1 text-xs text-destructive">Excluir cartão</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">{cartao.jogo.map((n) => <span key={n} className={classeDezena(n)} title={dezenaAcertada(n) ? "Dezena acertada" : undefined}>{String(n).padStart(2, "0")}</span>)}</div>
          {acertosConcurso(cartao.jogo) && <p className="mt-2 font-semibold text-accent">{acertosConcurso(cartao.jogo)}</p>}
          {!!concursos.length && <p className="mt-2 text-xs text-muted-foreground">Melhor resultado histórico: {historico.melhor} acertos · {historico.premiados} concurso(s) com 4+ acertos.</p>}
        </div>;
      })}
    </section>
    <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-panel"><h2 className="font-display text-2xl tracking-wide">Probabilidades matemáticas</h2><p className="mt-1 text-xs text-muted-foreground">Probabilidade de acertar pelo menos 4, 5 ou 6 dezenas em um sorteio, calculada pela distribuição combinatória 6 entre 60.</p><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="p-2">Dezenas</th><th className="p-2">Quadra ou mais</th><th className="p-2">Quina ou mais</th><th className="p-2">Sena</th></tr></thead><tbody>{TAMANHOS.map((n) => <tr key={n} className={"border-b border-border/60 " + (n === tamanho ? "bg-accent/10" : "")}><td className="p-2 font-semibold">{n}</td><td className="p-2">{chance(n, 4)}</td><td className="p-2">{chance(n, 5)}</td><td className="p-2">{chance(n, 6)}</td></tr>)}</tbody></table></div><p className="mt-2 text-xs text-muted-foreground">Os valores são calculados por combinações possíveis (C(n,k) × C(60−n,6−k) / C(60,6)).</p></section>
    {analise && <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-panel"><h2 className="font-display text-2xl tracking-wide">Análise histórica dos cartões</h2><p className="mt-1 text-sm text-muted-foreground">Comparação com os {concursos.length} concursos carregados. Melhor pontuação: {analise.melhor} acertos · média geral: {analise.media.toFixed(2)}.</p><div className="mt-3 space-y-2">{analise.linhas.map((l) => <div key={l.indice} className="flex flex-wrap justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"><span>Cartão {l.indice}</span><span>Melhor: {l.melhor} · média: {l.media.toFixed(2)} acertos</span></div>)}</div></section>}
    <footer className="mt-8 text-center text-xs text-muted-foreground">Resultados consultados diretamente no <a className="underline" href="https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx" target="_blank" rel="noreferrer">Portal Loterias CAIXA</a>.</footer>
  </main></div>;
}
