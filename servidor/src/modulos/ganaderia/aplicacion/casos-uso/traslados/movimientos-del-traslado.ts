import { randomUUID } from 'node:crypto';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import type { Traslado } from '../../../dominio/traslado.js';
import { retirosHeredados } from '../movimientos-de-lote/retiro-del-paso.js';
import type { CabezasPorTrasladar } from './preparar-traslado-de-cabezas.js';

/**
 * La salida de una finca y la entrada en la otra de cada categoría, unidas por su `parId`. La entrada en otro lote se
 * lleva los retiros de carne y de huevos del origen.
 */
export function movimientosDelTraslado(
  traslado: Traslado,
  { origen, destino, lineas, retiro }: CabezasPorTrasladar,
  claveDeCaptura: string,
): MovimientoDeLote[] {
  const { id, empresaId, fecha, localidadDeOrigenId, localidadDeDestinoId } = traslado.instantanea();
  const heredado = retirosHeredados(retiro);
  return lineas.flatMap(({ categoria, cabezas }, i) => {
    const comun = { fecha, categoria, cabezas, claveDeCaptura, parId: randomUUID(), trasladoId: id.valor };
    const filas = [
      { tipo: 'traslado_salida' as const, loteId: origen.id.valor, localidadId: localidadDeOrigenId },
      { tipo: 'traslado_entrada' as const, loteId: destino.id.valor, localidadId: localidadDeDestinoId, ...heredado },
    ];
    return filas.map((fila, j) =>
      MovimientoDeLote.registrar(empresaId, {
        ...comun,
        ...fila,
        renglon: i * 2 + j + 1,
        pesoTotalKg: null,
        detalle: null,
      }),
    );
  });
}
