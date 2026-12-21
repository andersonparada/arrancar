import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { DescuentoDto } from '../../aplicacion/dto/descuento.dto.js';
import { esEmbargo, type PagoDeAnticipo } from '../../dominio/datos-de-descuento.js';
import { DescuentoProgramado } from '../../dominio/descuento-programado.js';
import type { descuentosProgramados } from './descuentos-programados.tablas.js';

type Fila = typeof descuentosProgramados.$inferSelect;

const centavosONulo = (monto: string | null): number | null => (monto === null ? null : aCentavos(monto));
const textoONulo = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

/** El pago del anticipo, si la fila lo trae completo. */
function pagoDe(fila: Fila): PagoDeAnticipo | null {
  if (fila.formaDePago === null || fila.fechaDePago === null) return null;
  return {
    forma: fila.formaDePago,
    fecha: fila.fechaDePago,
    movimientoId: fila.movimientoId,
    pagador: fila.pagador,
    pagadoPor: fila.pagadoPor,
  };
}

/** Lo que la fila, la entidad y la pantalla guardan igual; lo demás (dinero y pago) cada uno lo arma a su manera. */
type Comunes = Pick<
  Fila,
  | 'trabajadorId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'conceptoId'
  | 'clase'
  | 'forma'
  | 'porcentaje'
  | 'fechaDeInicio'
  | 'juzgado'
  | 'expediente'
  | 'fechaDeNotificacion'
  | 'beneficiarioTerceroId'
  | 'autorizacionEscrita'
  | 'alcanzaAguinaldoYBono14'
  | 'incluyeBonificacion'
  | 'alimentosAtrasadosDesde'
  | 'enLaLiquidacion'
  | 'alcanzaIndemnizacion'
  | 'estado'
  | 'motivo'
>;

const comunes = (f: Comunes): Comunes => ({
  trabajadorId: f.trabajadorId,
  localidadId: f.localidadId,
  grupoDePagoId: f.grupoDePagoId,
  conceptoId: f.conceptoId,
  clase: f.clase,
  forma: f.forma,
  porcentaje: f.porcentaje,
  fechaDeInicio: f.fechaDeInicio,
  juzgado: f.juzgado,
  expediente: f.expediente,
  fechaDeNotificacion: f.fechaDeNotificacion,
  beneficiarioTerceroId: f.beneficiarioTerceroId,
  autorizacionEscrita: f.autorizacionEscrita,
  alcanzaAguinaldoYBono14: f.alcanzaAguinaldoYBono14,
  incluyeBonificacion: f.incluyeBonificacion,
  alimentosAtrasadosDesde: f.alimentosAtrasadosDesde,
  enLaLiquidacion: f.enLaLiquidacion,
  alcanzaIndemnizacion: f.alcanzaIndemnizacion,
  estado: f.estado,
  motivo: f.motivo,
});

/** Las columnas del pago del anticipo; vacías si no lo lleva. */
const columnasDelPago = (pago: PagoDeAnticipo | null) =>
  pago === null
    ? { formaDePago: null, movimientoId: null, pagador: null, fechaDePago: null, pagadoPor: null }
    : {
        formaDePago: pago.forma,
        movimientoId: pago.movimientoId,
        pagador: pago.pagador,
        fechaDePago: pago.fecha,
        pagadoPor: pago.pagadoPor,
      };

/**
 * Por qué terminó el descuento una planilla aprobada: un embargo que la planilla terminó con saldo (o sin monto total) acabó
 * con la relación laboral; todo lo demás se terminó porque cubrió su monto total.
 */
function terminadoPorDe(fila: Fila, saldoCentavos: number | null): DescuentoDto['terminadoPor'] {
  if (fila.cubiertoEnPlanillaId === null) return null;
  const conSaldo = saldoCentavos === null || saldoCentavos > 0;
  return esEmbargo(fila.clase) && conSaldo ? 'fin_de_la_relacion' : 'cubierto';
}

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeDescuento = {
  aEntidad(fila: Fila): DescuentoProgramado {
    return DescuentoProgramado.reconstruir({
      ...comunes(fila),
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      cuotaCentavos: centavosONulo(fila.cuota),
      montoTotalCentavos: centavosONulo(fila.montoTotal),
      montoEnLaLiquidacionCentavos: centavosONulo(fila.montoEnLaLiquidacion),
      pago: pagoDe(fila),
    });
  },

  aFila(descuento: DescuentoProgramado): typeof descuentosProgramados.$inferInsert {
    const p = descuento.instantanea();
    return {
      ...comunes(p),
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      cuota: textoONulo(p.cuotaCentavos),
      montoTotal: textoONulo(p.montoTotalCentavos),
      montoEnLaLiquidacion: textoONulo(p.montoEnLaLiquidacionCentavos),
      ...columnasDelPago(p.pago),
    };
  },

  /** La fila como la ve la pantalla, con lo descontado en planillas aprobadas (centavos). */
  aDto(fila: Fila, descontadoCentavos: number): DescuentoDto {
    const total = centavosONulo(fila.montoTotal);
    return {
      ...comunes(fila),
      id: fila.id,
      cuota: fila.cuota,
      montoTotal: fila.montoTotal,
      montoEnLaLiquidacion: fila.montoEnLaLiquidacion,
      descontado: deCentavos(descontadoCentavos),
      saldo: total === null ? null : deCentavos(total - descontadoCentavos),
      terminadoPor: terminadoPorDe(fila, total === null ? null : total - descontadoCentavos),
      ...columnasDelPago(pagoDe(fila)),
      registradoPor: fila.creadoPor,
      pagadoPor: fila.pagadoPor,
    };
  },
};
