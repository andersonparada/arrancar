const cuantas = (n: number) => `${n} ${n === 1 ? 'labor' : 'labores'}`;

/** Lo que pasó al traer las labores, en una frase, y qué falta por hacer. */
export function resultadoDeTraer({ creadas, enlazadas }: { creadas: number; enlazadas: number }): string {
  if (!enlazadas) return 'No había labores de Cultivos por traer.';
  const nuevas = creadas ? `Se crearon ${cuantas(creadas)}: póngales precio.` : 'No hizo falta crear ninguna.';
  return `Se enlazaron ${cuantas(enlazadas)} de Cultivos. ${nuevas}`;
}
