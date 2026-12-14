import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Asignacion, type AsignacionId, type DatosDeAsignacion } from '../../dominio/asignacion.js';
import type { asignaciones } from './asignaciones.tablas.js';

type FilaDeAsignacion = typeof asignaciones.$inferSelect;

/** Los datos de la asignación tal como se guardaron. */
function datosDe(fila: FilaDeAsignacion): DatosDeAsignacion {
  return {
    fecha: fila.fecha,
    fechaDelOrigen: fila.fechaDelOrigen,
    localidadId: fila.localidadId,
    cicloId: fila.cicloId,
    rubroId: fila.rubroId,
    origen: fila.origen,
    lineaDeDocumentoId: fila.lineaDeDocumentoId,
    documentoDeCompraId: fila.documentoDeCompraId,
    movimientoBancarioId: fila.movimientoBancarioId,
    conceptoDeGastoId: fila.conceptoDeGastoId,
    conceptoBancarioId: fila.conceptoBancarioId,
    montoCentavos: aCentavos(fila.monto),
    observaciones: fila.observaciones,
  };
}

/** Entre la fila de `cultivos.asignaciones` y la entidad. Las marcas de tiempo y la autoría no llegan al dominio. */
export const mapeadorDeAsignacion = {
  aEntidad(fila: FilaDeAsignacion): Asignacion {
    return Asignacion.reconstruir({
      ...datosDe(fila),
      id: Identificador.desde<'Asignacion'>(fila.id) as AsignacionId,
      empresaId: Identificador.desde<'Empresa'>(fila.empresaId),
      anio: fila.anio,
      numero: fila.numero,
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulada' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(asignacion: Asignacion): typeof asignaciones.$inferInsert {
    const p = asignacion.instantanea();
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      anio: p.anio,
      numero: p.numero,
      fecha: p.fecha,
      fechaDelOrigen: p.fechaDelOrigen,
      localidadId: p.localidadId,
      cicloId: p.cicloId,
      rubroId: p.rubroId,
      origen: p.origen,
      lineaDeDocumentoId: p.lineaDeDocumentoId,
      documentoDeCompraId: p.documentoDeCompraId,
      movimientoBancarioId: p.movimientoBancarioId,
      conceptoDeGastoId: p.conceptoDeGastoId,
      conceptoBancarioId: p.conceptoBancarioId,
      monto: deCentavos(p.montoCentavos),
      observaciones: p.observaciones,
    };
  },
};
