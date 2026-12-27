import {
  AutorizacionDesactualizada,
  DevolucionConFechaAnterior,
  DevolucionEnUnSoloPago,
  DevolucionExcedeLoAutorizado,
  QuienAutorizoNoDevuelve,
  ReintegroDeEmbargoSinAutorizacion,
} from './errores-de-embargo.js';

/** Una devolución autorizada de una orden y lo que todavía no se ha reintegrado con ella. */
export interface DevolucionAutorizada {
  id: string;
  /** `devolver` la ordena el juzgado; `devolver_de_mas` es lo retenido de más y sale completa. */
  tipo: 'devolver' | 'devolver_de_mas';
  resueltaPor: string | null;
  montoCentavos: number;
  disponibleCentavos: number;
}

interface Entrega {
  montoCentavos: number;
  usuarioId: string;
}

/** Quien autorizó no entrega; si no se sabe quién autorizó, nadie. */
const entregaOtraPersona = (autorizada: DevolucionAutorizada, usuarioId: string): boolean =>
  autorizada.resueltaPor !== null && autorizada.resueltaPor !== usuarioId;

/** Lo de más se entrega completo, de una vez. @throws DevolucionEnUnSoloPago */
function exigirCompleta({ tipo, montoCentavos }: DevolucionAutorizada, monto: number): void {
  if (tipo === 'devolver_de_mas' && monto !== montoCentavos) throw new DevolucionEnUnSoloPago(montoCentavos);
}

/**
 * La autorización con que sale el reintegro de un embargo: de otra persona y con cupo.
 * @throws ReintegroDeEmbargoSinAutorizacion, QuienAutorizoNoDevuelve, DevolucionExcedeLoAutorizado o
 *   DevolucionEnUnSoloPago.
 */
export function elegirDevolucion(autorizadas: readonly DevolucionAutorizada[], entrega: Entrega): DevolucionAutorizada {
  if (autorizadas.length === 0) throw new ReintegroDeEmbargoSinAutorizacion();
  const ajenas = autorizadas.filter((autorizada) => entregaOtraPersona(autorizada, entrega.usuarioId));
  if (ajenas.length === 0) throw new QuienAutorizoNoDevuelve();
  const elegida = ajenas.find((autorizada) => autorizada.disponibleCentavos >= entrega.montoCentavos);
  if (!elegida) throw new DevolucionExcedeLoAutorizado(Math.max(...ajenas.map((a) => a.disponibleCentavos)));
  exigirCompleta(elegida, entrega.montoCentavos);
  return elegida;
}

/**
 * Quién puede pagar el reintegro que esperaba.
 * @throws ReintegroDeEmbargoSinAutorizacion o QuienAutorizoNoDevuelve.
 */
export function revisarDevolucionAlPagar(
  autorizada: DevolucionAutorizada | null,
  usuarioId: string,
): DevolucionAutorizada {
  if (!autorizada) throw new ReintegroDeEmbargoSinAutorizacion();
  if (!entregaOtraPersona(autorizada, usuarioId)) throw new QuienAutorizoNoDevuelve();
  return autorizada;
}

/** Lo que se entrega sigue pudiéndose devolver, medido otra vez (§43.7). @throws AutorizacionDesactualizada */
export function exigirDevolvible(montoCentavos: number, devolvibleCentavos: number): void {
  if (montoCentavos > devolvibleCentavos) throw new AutorizacionDesactualizada();
}

/** La devolución no sale con una fecha anterior a `minima`. @throws DevolucionConFechaAnterior */
export function exigirFechaDeDevolucion(fecha: string, minima: string): void {
  if (fecha < minima) throw new DevolucionConFechaAnterior(minima);
}
