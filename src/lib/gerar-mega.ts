export function tamanhoParaGerar(tamanho: number, fixas = 0, quantidade = 1): number {
  let efetivo = Math.max(6, tamanho, fixas + (quantidade > 1 ? 1 : 0));
  const combinacoes = (n: number, k: number) => {
    let total = 1;
    for (let i = 1; i <= k; i++) total = total * (n - i + 1) / i;
    return total;
  };
  while (efetivo < 20 && combinacoes(60 - fixas, efetivo - fixas) < quantidade) efetivo++;
  return efetivo;
}

export function gerarCartoesMega(fixas: number[], tamanho: number, quantidade: number): number[][] {
  const efetivo = tamanhoParaGerar(tamanho, fixas.length, quantidade);
  const todas = Array.from({ length: 60 }, (_, i) => i + 1);
  const escolhidas = [...new Set(fixas)].filter((n) => n >= 1 && n <= 60);
  if (!escolhidas.length || quantidade < 1 || efetivo > 20) return [];
  const uso = new Map(todas.map((n) => [n, 0]));
  const cartoes: number[][] = [];
  const vistos = new Set<string>();
  const distribuir = (numeros: number[]) => [...numeros]
    .map((n) => ({ n, uso: uso.get(n) ?? 0, ordem: Math.random() }))
    .sort((a, b) => a.uso - b.uso || a.ordem - b.ordem).map(({ n }) => n);
  const restantes = todas.filter((n) => !escolhidas.includes(n));
  for (let i = 0; i < quantidade; i++) {
    let jogo: number[] = [];
    for (let tentativa = 0; tentativa < 200; tentativa++) {
      const base = escolhidas;
      const extras = distribuir(restantes).slice(0, efetivo - base.length);
      jogo = [...base, ...extras].sort((a, b) => a - b);
      if (jogo.length === efetivo && !vistos.has(jogo.join(","))) break;
    }
    const chave = jogo.join(",");
    if (jogo.length !== efetivo || vistos.has(chave)) break;
    vistos.add(chave);
    cartoes.push(jogo);
    jogo.forEach((n) => uso.set(n, (uso.get(n) ?? 0) + 1));
  }
  return cartoes;
}
