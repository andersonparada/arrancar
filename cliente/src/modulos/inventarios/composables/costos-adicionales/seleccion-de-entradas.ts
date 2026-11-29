/** Marca o desmarca una entrada, conservando el orden en que se marcaron. */
export const alternarEntrada = (elegidas: readonly string[], id: string): string[] =>
  elegidas.includes(id) ? elegidas.filter((elegida) => elegida !== id) : [...elegidas, id];

/** Marca las entradas visibles que todavía no estaban marcadas; las que ya estaban no cambian de lugar. */
export const marcarVisibles = (elegidas: readonly string[], visibles: readonly string[]): string[] => [
  ...elegidas,
  ...visibles.filter((id) => !elegidas.includes(id)),
];

/** Desmarca las entradas visibles; las marcadas que el filtro esconde se conservan. */
export const desmarcarVisibles = (elegidas: readonly string[], visibles: readonly string[]): string[] =>
  elegidas.filter((id) => !visibles.includes(id));
