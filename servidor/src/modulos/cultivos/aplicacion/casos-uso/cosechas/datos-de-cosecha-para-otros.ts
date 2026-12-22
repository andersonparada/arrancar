import type { Ciclo } from '../../../dominio/ciclo.js';
import type { Cosecha } from '../../../dominio/cosecha.js';
import type { ProductoParaCosechar } from '../../puertos/cosechas.js';
import type { FilaNuevaDelAuxiliar } from '../../puertos/labores.js';

/** El tipo de inventario de cada artículo de los productos del cultivo. */
export function tiposDeInventarioDe(productos: readonly ProductoParaCosechar[]): Map<string, string> {
  return new Map(productos.map(({ articuloId, tipoDeInventario }) => [articuloId, tipoDeInventario]));
}

/** Lo que dicen los eventos de una cosecha y su ciclo; el tipo de inventario de cada artículo lo usa Contabilidad (§9.3). */
export function datosDeEventoDeCosecha(entrada: {
  empresaId: string;
  ciclo: Ciclo;
  cosecha: Cosecha;
  fecha: string;
  tiposDeInventario: ReadonlyMap<string, string>;
}) {
  const { empresaId, ciclo, cosecha, fecha, tiposDeInventario } = entrada;
  const { localidadId, cultivoId, clase } = ciclo.instantanea();
  const { id, documentoDeInventarioId, valuacion, cuentaDeOtrosIngresosId, renglones } = cosecha.instantanea();
  return {
    ...{ empresaId, localidadId, cultivoId, fecha, documentoDeInventarioId, valuacion, cuentaDeOtrosIngresosId },
    cicloId: ciclo.id.valor,
    claseDeCiclo: clase,
    cosechaId: id.valor,
    renglones: renglones.map(({ movimientoId, articuloId, costoCentavos }) => ({
      ...{ movimientoId, articuloId, costoCentavos },
      tipoDeInventario: tiposDeInventario.get(articuloId) ?? '',
    })),
  };
}

/**
 * La fila del auxiliar por lo que la cosecha sacó del ciclo (`cosecha`, resta): la suya, o la contraria si se anula. Una
 * cosecha de formación a valor de referencia no deja fila: no rebaja lo capitalizado.
 */
export function filaDeCosecha(
  cosecha: Cosecha,
  cambio: { fecha: string; montoCentavos: number; esReversa: boolean },
): FilaNuevaDelAuxiliar {
  const { id, empresaId, cicloId, localidadId } = cosecha.instantanea();
  return {
    ...{ cicloId, localidadId, ...cambio },
    rubroId: null,
    parcelaId: null,
    empresaId: empresaId.valor,
    origen: 'cosecha',
    origenId: id.valor,
  };
}
