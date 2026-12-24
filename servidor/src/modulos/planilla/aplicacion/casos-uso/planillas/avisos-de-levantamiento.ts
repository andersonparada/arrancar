import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';

/**
 * El aviso al aprobar cuando alguien de la planilla tiene un levantamiento por autorizar, para no retener de más. Quien no
 * ve embargos recibe un texto neutro: sin nombre, cantidad ni la palabra embargo (§43.6).
 */
export const avisoDeLevantamientoPorAutorizar = (verEmbargos: boolean): AvisoDePago =>
  verEmbargos
    ? {
        codigo: 'levantamiento_por_autorizar',
        detalle: 'Hay un levantamiento de embargo por autorizar de alguien de esta planilla: puede retener de más',
      }
    : { codigo: 'descuentos_por_revisar', detalle: 'Hay descuentos por revisar; pida a quien los administra' };
