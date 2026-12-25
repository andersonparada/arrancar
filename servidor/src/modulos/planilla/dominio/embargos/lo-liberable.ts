/**
 * Lo que una resolución del juzgado suelta de una línea frenada (`docs/modulos/diseno-planilla.md` §43.16, paso 6a): la
 * disputa de hoy menos la que habría dejando delante solo las órdenes que la resolución no nombra.
 */
import { medirRetenciones } from './disputa-de-la-retencion.js';
import type { PedidoSobreUnaLinea } from './frenan-las-demas.js';
import { loReservado } from './lo-reservado.js';
import type { RetencionesDeUnaPersona } from './retencion.js';

export interface PedidoDeLiberable extends PedidoSobreUnaLinea {
  lineaId: string;
}

export interface Liberable {
  /** Lo que de la línea está en disputa hoy (centavos). */
  enDisputa: number;
  /** Lo más que se puede pedir liberar, sin lo ya pagado ni lo autorizado que sirve (R9). */
  maximo: number;
}

/** Lo que la resolución suelta de la línea. Las condiciones que ella debe cumplir las exige la base. */
export function loLiberable(
  persona: RetencionesDeUnaPersona,
  { lineaId, nombradas, siempre }: PedidoDeLiberable,
): Liberable | null {
  const linea = persona.lineas.find((otra) => otra.lineaId === lineaId);
  if (!linea) return null;
  const { enDisputa, devuelto } = medirRetenciones(persona, { siempre }).get(lineaId)!;
  const reservado = loReservado(persona, linea, { nombradas, siempre });
  const porPagar = Math.max(0, linea.monto - devuelto - linea.pagadoLibre - linea.pagadoLiberado);
  const suelta = Math.min(enDisputa - reservado - linea.pagadoLiberado, porPagar - reservado);
  return { enDisputa, maximo: Math.max(0, suelta - linea.liberable) };
}
