import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PagoDePlanilla, ReciboDelPago, RetiroDePlanilla } from '../../dominio/pagos/datos-de-pago.js';
import type { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import type { pagos } from './pagos.tablas.js';
import type { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';

type FilaDePago = typeof pagos.$inferSelect;
type FilaDeReciboDelPago = typeof pagosDeRecibos.$inferSelect;
type FilaDeRetiro = typeof retirosDeEfectivo.$inferSelect;

export function reciboDelPago(
  fila: FilaDeReciboDelPago,
  persona: { trabajadorId: string; terceroId: string },
): ReciboDelPago {
  return {
    reciboId: fila.reciboId,
    trabajadorId: persona.trabajadorId,
    terceroId: persona.terceroId,
    montoCentavos: aCentavos(fila.monto),
    vigente: fila.vigente,
    entregadoEn: fila.entregadoEn?.toISOString() ?? null,
    entregadoPor: fila.entregadoPor,
    constancia: fila.constancia,
  };
}

export function pagoDePlanilla(fila: FilaDePago, recibos: ReciboDelPago[]): PagoDePlanilla {
  return {
    id: fila.id,
    numero: fila.numero,
    anio: fila.anio,
    forma: fila.forma,
    fecha: fila.fecha,
    montoCentavos: aCentavos(fila.monto),
    movimientoId: fila.movimientoId,
    retiroId: fila.retiroId,
    pagador: fila.pagador,
    estado: fila.estado,
    fechaDeAnulacion: fila.fechaDeAnulacion,
    motivoDeAnulacion: fila.motivoDeAnulacion,
    fechaDeEntrega: fila.fechaDeEntrega,
    reemplazaAId: fila.reemplazaAId,
    corregidoEn: fila.corregidoEn?.toISOString() ?? null,
    corregidoPor: fila.corregidoPor,
    motivoDeCorreccion: fila.motivoDeCorreccion,
    recibos,
  };
}

export function retiroDePlanilla(fila: FilaDeRetiro): RetiroDePlanilla {
  return {
    id: fila.id,
    numero: fila.numero,
    anio: fila.anio,
    forma: fila.forma,
    movimientoId: fila.movimientoId,
    custodio: fila.custodio,
    custodioUsuarioId: fila.custodioUsuarioId,
    creadoPor: fila.creadoPor,
    fecha: fila.fecha,
    montoCentavos: aCentavos(fila.monto),
    estado: fila.estado,
    sobranteCentavos: aCentavos(fila.sobrante),
    faltanteCentavos: aCentavos(fila.faltante),
    motivoDeFaltante: fila.motivoDeFaltante,
    destinoDelFaltante: fila.destinoDelFaltante,
    custodioTerceroId: fila.custodioTerceroId,
    movimientoDeDepositoId: fila.movimientoDeDepositoId,
    fechaDeAnulacion: fila.fechaDeAnulacion,
    motivoDeAnulacion: fila.motivoDeAnulacion,
  };
}
