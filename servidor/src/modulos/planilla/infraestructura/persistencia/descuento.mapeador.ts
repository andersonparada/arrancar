import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { DescuentoDto } from '../../aplicacion/dto/descuento.dto.js';
import { saldoDelDescuento } from '../../dominio/abonos/saldo-del-descuento.js';
import { esEmbargo, type ConstanciaDeDescuento, type PagoDeAnticipo } from '../../dominio/datos-de-descuento.js';
import { DescuentoProgramado, type PropiedadesDeDescuento } from '../../dominio/descuento-programado.js';
import { anulacionDe, columnasDeLaAnulacion } from './anulacion-del-descuento.mapeador.js';
import type { SumasDeAbonos } from './abonos-de-descuentos.drizzle.js';
import type { descuentosProgramados } from './descuentos-programados.tablas.js';
import { cierreDe, columnasDelCierre } from './descuento-cierre.mapeador.js';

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

/** La constancia, si la fila la trae (siempre con su tipo). */
function constanciaDe(fila: Fila): ConstanciaDeDescuento | null {
  if (fila.constanciaTipo === null) return null;
  return {
    tipo: fila.constanciaTipo,
    numero: fila.constanciaNumero,
    fecha: fila.constanciaFecha,
    archivoId: fila.constanciaArchivoId,
  };
}

/** Las columnas de la constancia; vacías si no la lleva. */
const columnasDeLaConstancia = (constancia: ConstanciaDeDescuento | null) =>
  constancia === null
    ? { constanciaTipo: null, constanciaNumero: null, constanciaFecha: null, constanciaArchivoId: null }
    : {
        constanciaTipo: constancia.tipo,
        constanciaNumero: constancia.numero,
        constanciaFecha: constancia.fecha,
        constanciaArchivoId: constancia.archivoId,
      };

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
  | 'subtipoDeDeuda'
  | 'periodosMinimosDelPlan'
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
  subtipoDeDeuda: f.subtipoDeDeuda,
  periodosMinimosDelPlan: f.periodosMinimosDelPlan,
  estado: f.estado,
  motivo: f.motivo,
});

/** La marca de error de registro, si la fila la trae. */
const porErrorDe = (fila: Fila) =>
  fila.anuladoPorError
    ? { dineroDeLaCaja: fila.dineroDeLaCaja, corregidoEnDescuentoId: fila.corregidoEnDescuentoId }
    : null;

const columnasDelError = (porError: PropiedadesDeDescuento['porError']) =>
  porError
    ? { anuladoPorError: true, ...porError }
    : { anuladoPorError: false, dineroDeLaCaja: null, corregidoEnDescuentoId: null };

const entregaAnteriorDe = (fila: Fila) =>
  fila.fechaDeEntregaAnterior === null
    ? null
    : { fecha: fila.fechaDeEntregaAnterior, vale: fila.valeDeEntregaAnterior };

const columnasDeLaEntregaAnterior = (entrega: PropiedadesDeDescuento['entregaAnterior']) => ({
  fechaDeEntregaAnterior: entrega?.fecha ?? null,
  valeDeEntregaAnterior: entrega?.vale ?? null,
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
 * El saldo que se muestra. En un embargo nunca es negativo: lo retenido sobre el total no es un saldo, se mide aparte y
 * se devuelve como lo retenido de más.
 */
function saldoALaVista(
  { clase, montoTotal }: Fila,
  cifras: Pick<SumasDeAbonos, 'abonado' | 'reintegrado'> & { descontado: number },
): number | null {
  const saldo = saldoDelDescuento({
    montoTotalCentavos: centavosONulo(montoTotal),
    tomadoCentavos: cifras.descontado,
    abonadoCentavos: cifras.abonado,
    reintegradoCentavos: cifras.reintegrado,
  });
  return saldo !== null && esEmbargo(clase) ? Math.max(0, saldo) : saldo;
}

/**
 * Por qué terminó el descuento una planilla aprobada: un embargo que la planilla terminó con saldo (o sin monto total) acabó
 * con la relación laboral; todo lo demás se terminó porque cubrió su monto total.
 */
function terminadoPorDe(fila: Fila, saldoCentavos: number | null): DescuentoDto['terminadoPor'] {
  if (fila.cubiertoEnPlanillaId === null) return null;
  const conSaldo = saldoCentavos === null || saldoCentavos > 0;
  return esEmbargo(fila.clase) && conSaldo ? 'fin_de_la_relacion' : 'cubierto';
}

/** Quién lo registró y pagó y, si se anuló por error, su marca. */
const usuariosYErrorDe = (fila: Fila) => ({
  registradoPor: fila.creadoPor,
  pagadoPor: fila.pagadoPor,
  anuladoPorError: fila.anuladoPorError,
  dineroDeLaCaja: fila.dineroDeLaCaja,
  corregidoEnDescuentoId: fila.corregidoEnDescuentoId,
  fechaDeEntregaAnterior: fila.fechaDeEntregaAnterior,
  valeDeEntregaAnterior: fila.valeDeEntregaAnterior,
});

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
      constancia: constanciaDe(fila),
      pago: pagoDe(fila),
      cierre: cierreDe(fila),
      porError: porErrorDe(fila),
      entregaAnterior: entregaAnteriorDe(fila),
      anulacion: anulacionDe(fila),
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
      ...columnasDeLaConstancia(p.constancia),
      ...columnasDelPago(p.pago),
      ...columnasDelCierre(p.cierre),
      ...columnasDelError(p.porError),
      ...columnasDeLaEntregaAnterior(p.entregaAnterior),
      ...columnasDeLaAnulacion(p.anulacion),
    };
  },

  /** La fila como la ve la pantalla, con lo descontado en planillas aprobadas y lo abonado o reintegrado (centavos). */
  aDto(fila: Fila, cifras: { descontado: number } & Partial<SumasDeAbonos>): DescuentoDto {
    const { descontado, abonado = 0, reintegrado = 0, reintegradoPorPagar = 0 } = cifras;
    const saldo = saldoALaVista(fila, { descontado, abonado, reintegrado });
    return {
      ...comunes(fila),
      id: fila.id,
      cuota: fila.cuota,
      montoTotal: fila.montoTotal,
      montoEnLaLiquidacion: fila.montoEnLaLiquidacion,
      descontado: deCentavos(descontado),
      abonado: deCentavos(abonado),
      reintegrado: deCentavos(reintegrado),
      reintegradoPorPagar: deCentavos(reintegradoPorPagar),
      saldo: saldo === null ? null : deCentavos(saldo),
      terminadoPor: terminadoPorDe(fila, saldo),
      ...columnasDeLaConstancia(constanciaDe(fila)),
      ...columnasDelPago(pagoDe(fila)),
      ...usuariosYErrorDe(fila),
    };
  },
};
