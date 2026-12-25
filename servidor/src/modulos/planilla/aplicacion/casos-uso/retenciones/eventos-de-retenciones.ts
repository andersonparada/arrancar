import type { ComoLoAnuloBancos } from '../../../../core/contratos/planilla.contratos.js';
import type { DatosDelPagoDeRetencionEnElEvento } from '../../../../core/contratos/planilla-retenciones.contratos.js';
import { PagoDeRetencionAnulado, RetencionPagada } from '../../../dominio/embargos/eventos-de-retencion.js';
import { PERMISO_PARA_VER_EMBARGOS, exigirReferenciaDeEmbargo } from '../../../dominio/referencia-de-embargo.js';
import type { PagoRegistrado } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

type Dependencias = Pick<DependenciasDeRetenciones, 'pagos' | 'bancos' | 'eventos'>;

interface PagoInformado {
  empresaId: string;
  pago: PagoRegistrado;
}

async function datosDelEvento(
  { pagos, bancos }: Dependencias,
  { empresaId, pago }: PagoInformado,
): Promise<DatosDelPagoDeRetencionEnElEvento> {
  const { clase, referencia } = await pagos.origenContable(pago.id);
  const { movimientoId } = pago;
  return {
    empresaId,
    pagoId: pago.id,
    anio: pago.anio,
    numero: pago.numero,
    fecha: pago.fecha,
    forma: pago.forma,
    movimientoId,
    cuentaBancariaId: movimientoId === null ? null : await bancos.cuentaDelMovimiento(movimientoId),
    montoCentavos: pago.montoCentavos,
    clase,
    beneficiarioTerceroId: pago.beneficiarioId,
    reserva: pago.deEmbargo
      ? { permiso: PERMISO_PARA_VER_EMBARGOS, referencia: exigirReferenciaDeEmbargo(referencia) }
      : null,
  };
}

/** Publica `planilla.retencion_pagada` dentro de la transacción del pago. */
export async function publicarRetencionPagada(dependencias: Dependencias, informado: PagoInformado): Promise<void> {
  await dependencias.eventos.publicar([new RetencionPagada(await datosDelEvento(dependencias, informado))]);
}

/** Publica `planilla.pago_de_retencion_anulado`; la fecha es la contable, la misma que queda en el pago. */
export async function publicarPagoDeRetencionAnulado(
  dependencias: Dependencias,
  {
    fechaDeAnulacion,
    anulacionEnBancos,
    ...informado
  }: PagoInformado & ComoLoAnuloBancos & { fechaDeAnulacion: string },
): Promise<void> {
  const datos = await datosDelEvento(dependencias, informado);
  await dependencias.eventos.publicar([new PagoDeRetencionAnulado({ ...datos, fechaDeAnulacion, anulacionEnBancos })]);
}
