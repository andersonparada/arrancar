import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AnticipoInvalido } from '../../../dominio/errores-de-descuento.js';
import type { SolicitudDeAnticipo } from '../../dto/descuento.dto.js';

/**
 * Un anticipo no lleva nada de embargo ni de lo que alcanza la orden. Guarda la foto de los períodos mínimos de su plan
 * (`planilla.anticipos.periodos_minimos`) y puede traer la constancia del trabajador (aumento de deuda).
 */
export function datosDeAnticipo(
  trabajadorId: string,
  conceptoId: string,
  opciones: { autorizacionEscrita: boolean; periodosMinimos: number },
) {
  return {
    trabajadorId,
    conceptoId,
    clase: 'anticipo' as const,
    subtipoDeDeuda: null,
    constancia: null,
    periodosMinimosDelPlan: opciones.periodosMinimos,
    juzgado: null,
    expediente: null,
    fechaDeNotificacion: null,
    beneficiarioTerceroId: null,
    autorizacionEscrita: opciones.autorizacionEscrita,
    alcanzaAguinaldoYBono14: false,
    incluyeBonificacion: false,
    alimentosAtrasadosDesde: null,
    enLaLiquidacion: null,
    montoEnLaLiquidacionCentavos: null,
    alcanzaIndemnizacion: false,
  };
}

/** El monto entregado: un número positivo con hasta dos decimales. @throws AnticipoInvalido */
export function montoDelAnticipo(texto: string): number {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(texto.trim()) || aCentavos(texto) <= 0) {
    throw new AnticipoInvalido('Escriba el monto del anticipo como un número mayor que cero, con hasta dos decimales.');
  }
  return aCentavos(texto);
}

/**
 * La cuota del anticipo: la que se pidió o, por omisión, el monto entre los períodos mínimos del plan (cinco o más, CT
 * art. 99), o todo en la primera planilla si consta la autorización escrita. El dominio revisa el plazo mínimo.
 */
export function laCuota(
  solicitud: Pick<SolicitudDeAnticipo, 'cuota' | 'porcentaje' | 'autorizacionEscrita' | 'valeDelPeriodo'>,
  monto: number,
  periodosMinimos: number,
) {
  if (solicitud.valeDelPeriodo === true)
    return { forma: 'vale_del_periodo' as const, cuotaCentavos: null, porcentaje: null };
  if (solicitud.porcentaje)
    return { forma: 'porcentaje' as const, cuotaCentavos: null, porcentaje: solicitud.porcentaje };
  const porOmision = solicitud.autorizacionEscrita === true ? monto : Math.ceil(monto / periodosMinimos);
  const cuota = solicitud.cuota ? aCentavos(solicitud.cuota) : porOmision;
  return { forma: 'cuota' as const, cuotaCentavos: cuota, porcentaje: null };
}
