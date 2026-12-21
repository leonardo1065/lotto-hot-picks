export function tamanhoParaGerar(tamanho: number, fixas: number, quantidade: number): number {
  return Math.max(6, tamanho, fixas + (quantidade > 1 ? 1 : 0));
}

export function gerarCartoesMega(fixas: number[], tamanho: number, quantidade: number): number[][] {
  const efetivo = tamanhoParaGerar(tamanho, fixas.length, quantidade);
  if (!fixas.length || efetivo > 20 || quantidade < 1) return [];
  const base = Array.from({ length: 60 }, (_, i) => i + 1).filter((n) => !fixas.includes(n));
  for (let i = base.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  const faltam = efetivo - fixas.length;
  const cartoes: number[][] = [];
  const vistos = new Set<string>();
  const adicionar = (complemento: number[]) => {
    const jogo = [...fixas, ...complemento].sort((a, b) => a - b);
    const chave = jogo.join(",");
    if (!vistos.has(chave)) { vistos.add(chave); cartoes.push(jogo); }
  };
  for (let i = 0; i < quantidade && cartoes.length < quantidade && faltam > 0; i++) {
    const inicio = (i * faltam) % base.length;
    adicionar(Array.from({ length: faltam }, (_, j) => base[(inicio + j) % base.length]));
  }
  const indices = Array.from({ length: faltam }, (_, i) => i);
  while (cartoes.length < quantidade && faltam > 0) {
    adicionar(indices.map((i) => base[i]));
    let i = faltam - 1;
    while (i >= 0 && indices[i] === base.length - faltam + i) i--;
    if (i < 0) break;
    indices[i]++;
    for (let j = i + 1; j < faltam; j++) indices[j] = indices[j - 1] + 1;
  }
  if (faltam === 0) adicionar([]);
  return cartoes;
}
