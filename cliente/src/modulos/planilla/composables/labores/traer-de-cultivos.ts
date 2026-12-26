const cuantas = (n: number) => `${n} ${n === 1 ? 'labor' : 'labores'}`;

/** Lo que pasó al traer las labores, en una frase, y qué falta por hacer. */
export function resultadoDeTraer(traido: { creadas: number; enlazadas: number; conDestino: number }): string {
  const { creadas, enlazadas, conDestino } = traido;
  const comunes = conDestino ? ` ${cuantas(conDestino)} sin destino ahora van al trabajo común del campo.` : '';
  if (!enlazadas) return `No había labores de Cultivos por traer.${comunes}`;
  const nuevas = creadas ? `Se crearon ${cuantas(creadas)}: póngales precio.` : 'No hizo falta crear ninguna.';
  return `Se enlazaron ${cuantas(enlazadas)} de Cultivos. ${nuevas}${comunes}`;
}

/** La pregunta «¿En qué se trabaja?» nombra a Cultivos: solo sale cuando la empresa lo tiene activo. */
export const TEXTOS_DE_ENLACE = {
  cual: '¿Cuál labor de Cultivos?',
  ningunaLibre: 'No queda ninguna labor de Cultivos libre. Agréguela en Cultivos, Tipos de labor, y vuelva.',
  irALosTipos: 'Ir a Tipos de labor',
  sinAccesoALosTipos: 'Pídalo a quien administra Cultivos.',
  faltaElegir: 'Elija la labor de Cultivos.',
  enlazada: (nombre: string) => `En una siembra: enlazada con «${nombre}» de Cultivos.`,
};
