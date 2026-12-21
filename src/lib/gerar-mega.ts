export function tamanhoParaGerar(tamanho: number): number {
  return Math.max(6, Math.min(20, Math.floor(tamanho)));
}

export function gerarCartoesMega(fixas: number[], tamanho: number, quantidade: number): number[][] {
  const efetivo = tamanhoParaGerar(tamanho);
  const escolhidas = [...new Set(fixas)].filter((n) => Number.isInteger(n) && n >= 1 && n <= 60);
  if (!escolhidas.length || quantidade < 1) return [];

  const todas = Array.from({ length: 60 }, (_, i) => i + 1);
  // Com uma seleção maior, sorteia apenas entre as escolhidas.
  // Com o tamanho exato, troca uma dezena por uma das restantes para variar.
  const substituirUma = escolhidas.length === efetivo && quantidade > 1;
  const variaveis = escolhidas.length >= efetivo ? escolhidas : todas.filter((n) => !escolhidas.includes(n));
  const obrigatorias = substituirUma ? [] : escolhidas.length < efetivo ? escolhidas : [];
  const faltam = efetivo - obrigatorias.length;
  const cartoes: number[][] = [];
  const vistos = new Set<string>();
  const adicionar = (extras: number[]) => {
    const jogo = [...obrigatorias, ...extras].sort((a, b) => a - b);
    const chave = jogo.join(",");
    if (!vistos.has(chave)) { vistos.add(chave); cartoes.push(jogo); }
  };
  if (substituirUma) {
    adicionar(escolhidas);
    if (cartoes.length >= quantidade) return cartoes;
    const fora = todas.filter((n) => !escolhidas.includes(n));
    for (let i = fora.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fora[i], fora[j]] = [fora[j], fora[i]];
    }
    for (const n of fora) {
      for (const retirada of escolhidas) {
        adicionar([...escolhidas.filter((x) => x !== retirada), n]);
        if (cartoes.length >= quantidade) return cartoes;
      }
    }
    return cartoes;
  }
  if (escolhidas.length === efetivo) {
    adicionar(escolhidas);
    return cartoes;
  }
  for (let tentativa = 0; tentativa < quantidade * 20 && cartoes.length < quantidade; tentativa++) {
    const sorteadas = [...variaveis];
    for (let i = sorteadas.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [sorteadas[i], sorteadas[j]] = [sorteadas[j], sorteadas[i]];
    }
    adicionar(sorteadas.slice(0, faltam));
  }
  const indices = Array.from({ length: faltam }, (_, i) => i);
  while (cartoes.length < quantidade && faltam > 0) {
    adicionar(indices.map((i) => variaveis[i]));
    let i = faltam - 1;
    while (i >= 0 && indices[i] === variaveis.length - faltam + i) i--;
    if (i < 0) break;
    indices[i]++;
    for (let j = i + 1; j < faltam; j++) indices[j] = indices[j - 1] + 1;
  }
  return cartoes;
}
