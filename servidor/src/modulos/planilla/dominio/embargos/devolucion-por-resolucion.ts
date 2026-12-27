/** De qué líneas sale lo que una resolución ordena devolver: las que ninguna otra orden alcanza, de la más antigua. */
import type { LineaPorRepartir } from './lineas-por-devolver.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

const porAntiguedad = (a: LineaRetenida, b: LineaRetenida): number =>
  a.fechaDeDevengo.localeCompare(b.fechaDeDevengo) || a.lineaId.localeCompare(b.lineaId);

/** Lo que de la línea no se ha pagado, devuelto, liberado ni reasignado. */
const sinSalir = ({ monto, pagadoLibre, pagadoLiberado, liberable, devuelto }: LineaRetenida): number =>
  Math.max(0, monto - pagadoLibre - pagadoLiberado - liberable - devuelto);

export function lineasDevolviblesPorResolucion(
  persona: RetencionesDeUnaPersona,
  descuentoId: string,
): LineaPorRepartir[] {
  if (persona.ordenes.get(descuentoId)?.porError) return [];
  return persona.lineas
    .filter((linea) => linea.descuentoId === descuentoId && !linea.huboOtro && !linea.trasElCese)
    .sort(porAntiguedad)
    .flatMap((linea) => {
      const queda = sinSalir(linea);
      if (queda <= 0) return [];
      const { lineaId, monto: retenido } = linea;
      return [{ lineaDeReciboId: lineaId, devolvible: queda, retenido, correcto: 0, rehecho: {} }];
    });
}
