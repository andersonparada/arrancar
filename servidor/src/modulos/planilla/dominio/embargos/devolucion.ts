import {
  AutorizacionDesactualizada,
  DevolucionConFechaAnterior,
  DevolucionExcedeLoAutorizado,
  QuienAutorizoNoDevuelve,
  ReintegroDeEmbargoSinAutorizacion,
} from './errores-de-embargo.js';

/** Una devolución autorizada de una orden y lo que todavía no se ha reintegrado con ella. */
export interface DevolucionAutorizada {
  id: string;
  resueltaPor: string | null;
  disponibleCentavos: number;
}

interface Entrega {
  montoCentavos: number;
  /** Lo que hoy se puede devolver de la orden, medido otra vez (§43.7). */
  devolvibleCentavos: number;
  usuarioId: string;
}

/** Quien autorizó no entrega; si no se sabe quién autorizó, nadie. */
const entregaOtraPersona = (autorizada: DevolucionAutorizada, usuarioId: string): boolean =>
  autorizada.resueltaPor !== null && autorizada.resueltaPor !== usuarioId;

/**
 * La autorización con que sale el reintegro de un embargo: de otra persona, con cupo y sin pasar de lo que hoy se puede
 * devolver.
 * @throws ReintegroDeEmbargoSinAutorizacion, QuienAutorizoNoDevuelve, DevolucionExcedeLoAutorizado o
 *   AutorizacionDesactualizada.
 */
export function elegirDevolucion(autorizadas: readonly DevolucionAutorizada[], entrega: Entrega): DevolucionAutorizada {
  if (autorizadas.length === 0) throw new ReintegroDeEmbargoSinAutorizacion();
  const ajenas = autorizadas.filter((autorizada) => entregaOtraPersona(autorizada, entrega.usuarioId));
  if (ajenas.length === 0) throw new QuienAutorizoNoDevuelve();
  const elegida = ajenas.find((autorizada) => autorizada.disponibleCentavos >= entrega.montoCentavos);
  if (!elegida) throw new DevolucionExcedeLoAutorizado(Math.max(...ajenas.map((a) => a.disponibleCentavos)));
  if (entrega.montoCentavos > entrega.devolvibleCentavos) throw new AutorizacionDesactualizada();
  return elegida;
}

/**
 * Revisa otra vez la devolución al pagar el reintegro que esperaba.
 * @throws ReintegroDeEmbargoSinAutorizacion, QuienAutorizoNoDevuelve o AutorizacionDesactualizada.
 */
export function revisarDevolucionAlPagar(autorizada: DevolucionAutorizada | null, entrega: Entrega): void {
  if (!autorizada) throw new ReintegroDeEmbargoSinAutorizacion();
  if (!entregaOtraPersona(autorizada, entrega.usuarioId)) throw new QuienAutorizoNoDevuelve();
  if (entrega.montoCentavos > entrega.devolvibleCentavos) throw new AutorizacionDesactualizada();
}

/** La devolución no sale con una fecha anterior a `minima`. @throws DevolucionConFechaAnterior */
export function exigirFechaDeDevolucion(fecha: string, minima: string): void {
  if (fecha < minima) throw new DevolucionConFechaAnterior(minima);
}
