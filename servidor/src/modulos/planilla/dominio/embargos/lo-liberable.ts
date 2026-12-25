/**
 * Lo que una resolución del juzgado suelta de una línea frenada (`docs/modulos/diseno-planilla.md` §43.16, paso 6a): la
 * disputa de hoy menos la que habría dejando delante solo las órdenes que la resolución no nombra.
 */
import { medirRetenciones } from './disputa-de-la-retencion.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

export interface PedidoDeLiberable {
  lineaId: string;
  /** La orden de la ficha de la resolución y las que nombra. */
  nombradas: readonly string[];
  /** `freno_por_alimentos_posteriores = 'siempre'`. */
  siempre: boolean;
}

export interface Liberable {
  /** Lo que de la línea está en disputa hoy (centavos). */
  enDisputa: number;
  /** Lo más que se puede pedir liberar, sin lo ya pagado ni lo autorizado que sirve (R9). */
  maximo: number;
}

/**
 * La persona como si las órdenes nombradas, salvo la de la línea, no estuvieran: sin el piso ni lo detenido por un no
 * pagar, que la resolución levanta, y con lo liberado ya pagado contado como cualquier pago.
 */
function sinLasNombradas(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  nombradas: readonly string[],
): RetencionesDeUnaPersona {
  const fuera = new Set(nombradas.filter((id) => id !== linea.descuentoId));
  return {
    ...persona,
    lineas: persona.lineas.map((otra) => ({
      ...otra,
      piso: 0,
      pagadoLibre: otra.pagadoLibre + otra.pagadoLiberado,
      pagadoLiberado: 0,
    })),
    ordenes: new Map([...persona.ordenes].map(([id, orden]) => [id, { ...orden, detieneTodo: false, detenido: 0 }])),
    paraMedir: new Map(
      [...persona.paraMedir].map(([reciboId, ordenes]) => [
        reciboId,
        ordenes.filter(({ descuento }) => !fuera.has(descuento.id)),
      ]),
    ),
  };
}

/**
 * Lo retenido tras el cese está en disputa por la propia orden y no por otra: se suelta entero, con las condiciones que
 * la base exige a la resolución.
 */
export function loLiberable(
  persona: RetencionesDeUnaPersona,
  { lineaId, nombradas, siempre }: PedidoDeLiberable,
): Liberable | null {
  const linea = persona.lineas.find((otra) => otra.lineaId === lineaId);
  if (!linea) return null;
  const { enDisputa, devuelto } = medirRetenciones(persona, { siempre }).get(lineaId)!;
  const sinNombradas = linea.trasElCese
    ? 0
    : medirRetenciones(sinLasNombradas(persona, linea, nombradas), { siempre }).get(lineaId)!.enDisputa;
  const porPagar = Math.max(0, linea.monto - devuelto - linea.pagadoLibre - linea.pagadoLiberado);
  const suelta = Math.min(enDisputa - sinNombradas - linea.pagadoLiberado, porPagar);
  return { enDisputa, maximo: Math.max(0, suelta - linea.liberable) };
}
