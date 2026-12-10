import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Aplicacion } from '../../dominio/aplicacion.js';
import type { RenglonDeAplicacionDatos } from '../../dominio/datos-de-aplicacion.js';
import type { aplicaciones } from './aplicaciones.tablas.js';
import type { renglonesDeAplicacion } from './renglones-de-aplicacion.tablas.js';

type FilaDeAplicacion = typeof aplicaciones.$inferSelect;
type FilaDeRenglon = typeof renglonesDeAplicacion.$inferSelect;

const nuloOCentavos = (texto: string | null): number | null => (texto === null ? null : aCentavos(texto));
const nuloOTexto = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

function renglonAEntidad(fila: FilaDeRenglon): RenglonDeAplicacionDatos {
  return {
    articuloId: fila.articuloId,
    loteId: fila.loteId,
    cantidad: fila.cantidad,
    cantidadOriginal: fila.cantidadOriginal,
    unidadOriginalId: fila.unidadOriginalId,
    movimientoId: fila.movimientoId,
    costoCentavos: aCentavos(fila.costo),
    dosisPorHectarea: fila.dosisPorHectarea,
    diasDeCarencia: fila.diasDeCarencia,
  };
}

/** Traduce entre las filas de la aplicación y de sus renglones, y la entidad. */
export const mapeadorDeAplicacion = {
  aEntidad(fila: FilaDeAplicacion, renglones: readonly FilaDeRenglon[]): Aplicacion {
    const { anio, numero, cicloId, localidadId, laborId, parcelaId, fecha, bodegaId, rubroId, carenciaHasta } = fila;
    return Aplicacion.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      ...{ anio, numero, cicloId, localidadId, laborId, parcelaId, fecha, bodegaId, rubroId, carenciaHasta },
      documentoDeInventarioId: fila.documentoDeInventarioId,
      costoTotalCentavos: aCentavos(fila.costoTotal),
      aplicador: fila.aplicador,
      responsableTecnico: fila.responsableTecnico,
      areaTratadaCentesimas: nuloOCentavos(fila.areaTratadaM2),
      observaciones: fila.observaciones,
      renglones: renglones.map(renglonAEntidad),
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulada' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(aplicacion: Aplicacion): typeof aplicaciones.$inferInsert {
    const p = aplicacion.instantanea();
    const { anio, numero, cicloId, localidadId, laborId, parcelaId, fecha, bodegaId, rubroId } = p;
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      ...{ anio, numero, cicloId, localidadId, laborId, parcelaId, fecha, bodegaId, rubroId },
      documentoDeInventarioId: p.documentoDeInventarioId,
      costoTotal: deCentavos(p.costoTotalCentavos),
      aplicador: p.aplicador,
      responsableTecnico: p.responsableTecnico,
      areaTratadaM2: nuloOTexto(p.areaTratadaCentesimas),
      carenciaHasta: p.carenciaHasta,
      observaciones: p.observaciones,
      estado: p.estado,
    };
  },

  renglonesAFilas(aplicacion: Aplicacion): Array<typeof renglonesDeAplicacion.$inferInsert> {
    const { id, empresaId, localidadId, bodegaId, renglones } = aplicacion.instantanea();
    return renglones.map((renglon) => ({
      empresaId: empresaId.valor,
      aplicacionId: id.valor,
      localidadId,
      bodegaId,
      articuloId: renglon.articuloId,
      loteId: renglon.loteId,
      cantidad: renglon.cantidad,
      cantidadOriginal: renglon.cantidadOriginal,
      unidadOriginalId: renglon.unidadOriginalId,
      movimientoId: renglon.movimientoId,
      costo: deCentavos(renglon.costoCentavos),
      dosisPorHectarea: renglon.dosisPorHectarea,
      diasDeCarencia: renglon.diasDeCarencia,
    }));
  },
};
