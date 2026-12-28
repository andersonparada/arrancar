/**
 * Eventos del pago a terceros de lo retenido (PL-EMB, `docs/modulos/diseno-planilla.md` §43.16). El dinero va en centavos
 * enteros. No llevan renglones, ni cuántos son, ni pagador, receptor, coincidencias, separación, autorización o disputa:
 * nada de eso sale de Planilla. Los escucha Contabilidad.
 */

import type { ReservaDeLecturaEnLinea } from './contabilidad.contratos.js';
import type { ComoLoAnuloBancos } from './planilla.contratos.js';
import type { ClaseDeDescuentoEnElEvento } from './planilla-descuentos.contratos.js';

export interface DatosDelPagoDeRetencionEnElEvento {
  empresaId: string;
  pagoId: string;
  anio: number;
  numero: number;
  fecha: string;
  forma: 'transferencia' | 'sin_banco';
  movimientoId: string | null;
  /** La cuenta del movimiento de Bancos; nula sin banco. */
  cuentaBancariaId: string | null;
  montoCentavos: number;
  /** Un pago que no es de embargo puede mezclar clases: todas dan la misma cuenta, así que va una. */
  clase: Exclude<ClaseDeDescuentoEnElEvento, 'anticipo' | 'deuda_con_el_patrono'>;
  /** A quien se le acreditó lo retenido, aunque el dinero vaya al juzgado: así su auxiliar queda en cero. */
  beneficiarioTerceroId: string;
  /** Solo en un embargo: Contabilidad oculta el beneficiario a quien no tenga el permiso (P-14). */
  reserva: ReservaDeLecturaEnLinea | null;
}

/** Un lado de una reasignación: la orden que pierde o la que recibe lo retenido. */
export interface LadoDeLaReasignacion {
  clase: 'embargo_alimentos' | 'embargo_comun';
  /** El acreditado en la línea, en la que pierde; el que vio quien autorizó, en la que recibe. */
  beneficiarioTerceroId: string;
  reserva: ReservaDeLecturaEnLinea;
}

/** Lo retenido pasó de una orden a otra. No lleva trabajador, expediente ni motivo. */
export interface DatosDeLaReasignacionEnElEvento {
  empresaId: string;
  autorizacionId: string;
  /** El día en que se autorizó o, al quitarla, en que se quitó. */
  fecha: string;
  montoCentavos: number;
  origen: LadoDeLaReasignacion;
  destino: LadoDeLaReasignacion;
}

/** El pago a la SAT del ISR retenido de un mes. */
export interface DatosDelPagoDeIsrEnElEvento {
  empresaId: string;
  pagoId: string;
  mes: string;
  fecha: string;
  movimientoId: string;
  /** La cuenta de donde salió el pago (A1). */
  cuentaBancariaId: string | null;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se pagó a un tercero lo retenido. */
    'planilla.retencion_pagada': DatosDelPagoDeRetencionEnElEvento;
    /** Se anuló ese pago: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.pago_de_retencion_anulado': DatosDelPagoDeRetencionEnElEvento &
      ComoLoAnuloBancos & { fechaDeAnulacion: string };
    /** Lo retenido por una orden pasó a otra. */
    'planilla.retencion_reasignada': DatosDeLaReasignacionEnElEvento;
    /** Se quitó ese traslado antes de pagarlo. */
    'planilla.reasignacion_de_retencion_quitada': DatosDeLaReasignacionEnElEvento;
  }
}
