import type { Aplicacion } from '../../../dominio/aplicacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { FilaNuevaDelAuxiliar } from '../../puertos/labores.js';

/** El tipo de inventario de cada artículo, para que Contabilidad use el inventario de ese tipo (§9.3). */
export function tiposDeInventarioDe(insumos: ReadonlyMap<string, { tipoDeInventario: string }>): Map<string, string> {
  return new Map([...insumos].map(([articuloId, insumo]) => [articuloId, insumo.tipoDeInventario]));
}

/** Lo que cargó el ciclo y lo que se llevó a variación: su suma es el costo del renglón en el kardex. */
function costosDelRenglon(costoCentavos: number, variacionCentavos: number) {
  return { costoCentavos: costoCentavos - variacionCentavos, variacionCentavos };
}

/** Lo que dicen los eventos de una aplicación y su ciclo. */
export function datosDeEventoDeInsumos(entrada: {
  empresaId: string;
  ciclo: Ciclo;
  aplicacion: Aplicacion;
  fecha: string;
  tiposDeInventario: ReadonlyMap<string, string>;
  /** Lo llevado a variación por movimiento: se resta del costo de cada renglón. */
  variaciones?: ReadonlyMap<string, number>;
}) {
  const { empresaId, ciclo, aplicacion, fecha, tiposDeInventario, variaciones } = entrada;
  const { localidadId, cultivoId, clase } = ciclo.instantanea();
  const { id, documentoDeInventarioId, renglones } = aplicacion.instantanea();
  return {
    ...{ empresaId, localidadId, cultivoId, fecha, documentoDeInventarioId },
    cicloId: ciclo.id.valor,
    claseDeCiclo: clase,
    aplicacionId: id.valor,
    renglones: renglones.map(({ movimientoId, articuloId, costoCentavos }) => ({
      ...{ movimientoId, articuloId },
      ...costosDelRenglon(costoCentavos, variaciones?.get(movimientoId) ?? 0),
      tipoDeInventario: tiposDeInventario.get(articuloId) ?? '',
    })),
  };
}

/** La fila del auxiliar por los insumos de la aplicación (`insumos`): la suya, o la contraria si se anula. */
export function filaDeInsumos(
  aplicacion: Aplicacion,
  cambio: { fecha: string; montoCentavos: number; esReversa: boolean },
): FilaNuevaDelAuxiliar {
  const { id, empresaId, cicloId, localidadId, rubroId, parcelaId } = aplicacion.instantanea();
  return {
    ...{ cicloId, localidadId, rubroId, parcelaId, ...cambio },
    empresaId: empresaId.valor,
    origen: 'insumos',
    origenId: id.valor,
  };
}
