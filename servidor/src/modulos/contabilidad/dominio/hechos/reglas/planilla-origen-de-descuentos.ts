import type { LineaPlanificada } from '../plan-de-hecho.js';
import type { ReservaDeLecturaEnLinea } from '../../../../core/contratos/contabilidad.contratos.js';
import type { ClaseDeDescuentoEnElEvento } from '../../../../core/contratos/planilla-descuentos.contratos.js';

/** Lo que hace falta para saber en qué rol vive lo que se le cobra o se le devuelve a una persona por un descuento. */
export interface OrigenDeUnDescuento {
  clase: ClaseDeDescuentoEnElEvento;
  /** El tercero del trabajador. */
  terceroId: string;
  /** Quien recibe lo retenido; solo en las clases que se retienen para un tercero. */
  beneficiarioTerceroId?: string | null;
  reserva?: ReservaDeLecturaEnLinea | null;
}

/**
 * La línea del rol que cargó la deuda o acreditó el descuento: el anticipo vive en `cuentas_por_cobrar_a_empleados`; la
 * deuda con el patrono, en `prestamos_y_deudas_de_empleados` (con la anterior como alternativa); lo retenido para un tercero,
 * en `retenciones_a_terceros_por_pagar`, con su beneficiario y, en el embargo, la reserva de P-14. Un abono, un reintegro y
 * una condonación usan siempre el mismo rol, tercero y reserva que el descuento de origen (partida doble; E1 y E2).
 */
export function lineaDelRolDeOrigen(
  origen: OrigenDeUnDescuento,
  importe: { debe: number } | { haber: number },
): LineaPlanificada {
  const importes = { debe: 'debe' in importe ? importe.debe : 0, haber: 'haber' in importe ? importe.haber : 0 };
  if (origen.clase === 'anticipo') {
    return { rol: 'cuentas_por_cobrar_a_empleados', terceroId: origen.terceroId, ...importes };
  }
  if (origen.clase === 'deuda_con_el_patrono') {
    return {
      rol: 'prestamos_y_deudas_de_empleados',
      terceroId: origen.terceroId,
      alternativa: { rol: 'cuentas_por_cobrar_a_empleados' },
      ...importes,
    };
  }
  return { ...retencionATercero(origen), ...importes };
}

/** Lo retenido para un tercero: su beneficiario y, en un embargo, la descripción neutra y la reserva de P-14. */
function retencionATercero(origen: OrigenDeUnDescuento): Omit<LineaPlanificada, 'debe' | 'haber'> {
  const esEmbargo = origen.clase === 'embargo_alimentos' || origen.clase === 'embargo_comun';
  return {
    rol: 'retenciones_a_terceros_por_pagar',
    terceroId: origen.beneficiarioTerceroId ?? null,
    ...(esEmbargo ? { descripcion: 'Retención judicial' } : {}),
    reserva: origen.reserva ?? null,
  };
}
