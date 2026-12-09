import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { MovimientoDeCaja } from '../../dominio/movimiento-de-caja.js';
import type { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

type Fila = typeof movimientosDeCaja.$inferSelect;

/** Traduce entre la fila de `movimientos_de_caja` y la entidad. */
export const mapeadorDeMovimiento = {
  aEntidad(fila: Fila): MovimientoDeCaja {
    return MovimientoDeCaja.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      turnoId: fila.turnoId,
      cajaId: fila.cajaId,
      numero: fila.numero,
      anioDeNumero: fila.anioDeNumero,
      tipo: fila.tipo,
      confirmacion: fila.confirmacion,
      confirmadoPor: fila.confirmadoPor,
      autorizacionId: fila.autorizacionId,
      medioId: fila.medioId,
      montoEnCentavos: aCentavos(fila.monto),
      conceptoId: fila.conceptoId,
      descripcion: fila.descripcion,
      referencia: fila.referencia,
      fotoArchivoId: fila.fotoArchivoId,
      documentoDeInventarioId: fila.documentoDeInventarioId,
      movimientoDeBancoId: fila.movimientoDeBancoId,
      movimientoRelacionadoId: fila.movimientoRelacionadoId,
      claveDeIdempotencia: fila.claveDeIdempotencia,
      estado: fila.estado,
    });
  },

  aFila(movimiento: MovimientoDeCaja): typeof movimientosDeCaja.$inferInsert {
    const { id, empresaId, montoEnCentavos, ...datos } = movimiento.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, monto: deCentavos(montoEnCentavos) };
  },
};
