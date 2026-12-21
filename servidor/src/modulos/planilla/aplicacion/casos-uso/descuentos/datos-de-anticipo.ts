import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AnticipoInvalido } from '../../../dominio/errores-de-descuento.js';
import type { SolicitudDeAnticipo } from '../../dto/descuento.dto.js';

/** Un anticipo no lleva nada de embargo ni de lo que alcanza la orden. */
export function datosDeAnticipo(trabajadorId: string, conceptoId: string, autorizacionEscrita: boolean) {
  return {
    trabajadorId,
    conceptoId,
    clase: 'anticipo' as const,
    juzgado: null,
    expediente: null,
    fechaDeNotificacion: null,
    beneficiarioTerceroId: null,
    autorizacionEscrita,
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
 * La cuota del anticipo: la que se pidió o, por omisión, el monto entre cinco períodos (CT art. 99), o todo en la primera
 * planilla si consta la autorización escrita. El dominio revisa el plazo mínimo.
 */
export function laCuota(solicitud: SolicitudDeAnticipo, monto: number) {
  if (solicitud.porcentaje)
    return { forma: 'porcentaje' as const, cuotaCentavos: null, porcentaje: solicitud.porcentaje };
  const porOmision = solicitud.autorizacionEscrita === true ? monto : Math.ceil(monto / PERIODOS_POR_OMISION);
  const cuota = solicitud.cuota ? aCentavos(solicitud.cuota) : porOmision;
  return { forma: 'cuota' as const, cuotaCentavos: cuota, porcentaje: null };
}

const PERIODOS_POR_OMISION = 5;
