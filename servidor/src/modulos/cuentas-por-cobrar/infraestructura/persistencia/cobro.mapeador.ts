import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosDeAnticipo } from '../../dominio/cobros/anticipos.js';
import type { Cobro } from '../../dominio/cobros/cobro.js';
import type { cobros } from './cobros.tablas.js';

type Fila = typeof cobros.$inferSelect;

function anticipoDeFila(fila: Fila): DatosDeAnticipo | null {
  if (fila.naturalezaDeAnticipo === null) return null;
  const { autorizacionFelDeAnticipo: autorizacionFel, serieDeAnticipo: serie, numeroDeAnticipo: numero } = fila;
  return {
    naturaleza: fila.naturalezaDeAnticipo,
    referenciaDeContrato: fila.referenciaDeContrato,
    fechaPactadaDePrestacion: fila.fechaPactadaDePrestacion,
    dte: autorizacionFel && serie && numero ? { autorizacionFel, serie, numero } : null,
  };
}

function rechazoDeFila({ fechaDeRechazo, motivoDeRechazo, movimientoDeRechazoId }: Fila): Cobro['rechazo'] {
  if (fechaDeRechazo === null || motivoDeRechazo === null) return null;
  return { fecha: fechaDeRechazo, motivo: motivoDeRechazo, movimientoId: movimientoDeRechazoId };
}

function fotoDeSaldosDeFila({ saldoAnterior, saldoNuevo }: Fila) {
  return {
    saldoAnteriorCentavos: saldoAnterior === null ? null : aCentavos(saldoAnterior),
    saldoNuevoCentavos: saldoNuevo === null ? null : aCentavos(saldoNuevo),
  };
}

/** Convierte la fila al dominio (el dinero en centavos enteros); la anulación y el rechazo se ven en el estado. */
export function cobroDeFila(fila: Fila): Cobro {
  return {
    id: fila.id,
    clienteId: fila.clienteId,
    numeracionId: fila.numeracionId,
    numero: fila.numero,
    anioDeNumero: fila.anioDeNumero,
    numeroImpreso: fila.numeroImpreso,
    forma: fila.forma,
    medio: fila.medio,
    fecha: fila.fecha,
    montoCentavos: aCentavos(fila.monto),
    movimientoId: fila.movimientoId,
    referencia: fila.referencia,
    bancoDelCheque: fila.bancoDelCheque,
    estado: fila.estado,
    rechazo: rechazoDeFila(fila),
    anticipo: anticipoDeFila(fila),
    depositoDeEfectivoId: fila.depositoDeEfectivoId,
    claseDeRecibo: fila.claseDeRecibo,
    grupoDePagoId: fila.grupoDePagoId,
    ventaId: fila.ventaId,
    ...fotoDeSaldosDeFila(fila),
  };
}
