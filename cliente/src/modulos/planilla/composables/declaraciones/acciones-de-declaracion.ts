import type { Declaracion, IsrDelMes } from '../../servicios/declaraciones.tipos';

/** Lo que quien mira puede hacer; solo oculta, el servidor valida siempre. */
export interface PermisosDeDeclaraciones {
  preparar: boolean;
  presentar: boolean;
  pagar: boolean;
  anular: boolean;
  /** Preparar, presentar, pagar y anular exigen también ver montos. */
  verMontos: boolean;
  /** Pagar sale de una cuenta de Bancos: sin Bancos activo y cuentas visibles no hay de dónde pagar. */
  puedePagarConBancos: boolean;
}

export interface AccionesDeDeclaracion {
  presentar: boolean;
  pagar: boolean;
  anular: boolean;
}

/** Qué botones lleva la ficha de una declaración según su estado y los permisos de quien la mira. */
export function accionesDeLaDeclaracion(
  declaracion: Pick<Declaracion, 'estado'>,
  permisos: PermisosDeDeclaraciones,
): AccionesDeDeclaracion {
  const { estado } = declaracion;
  return {
    presentar: estado === 'preparada' && permisos.presentar && permisos.verMontos,
    pagar: estado === 'presentada' && permisos.pagar && permisos.verMontos && permisos.puedePagarConBancos,
    anular: estado !== 'anulada' && permisos.anular && permisos.verMontos,
  };
}

export interface AccionesDelIsr {
  pagar: boolean;
  anular: boolean;
}

/** Pagar el ISR del mes si hay retenido y no hay pago vigente; anular el pago vigente. */
export function accionesDelIsr(
  isr: Pick<IsrDelMes, 'retenido' | 'pago'>,
  permisos: PermisosDeDeclaraciones,
): AccionesDelIsr {
  const retiene = isr.retenido !== null && Number(isr.retenido) > 0;
  return {
    pagar: retiene && isr.pago === null && permisos.pagar && permisos.verMontos && permisos.puedePagarConBancos,
    anular: isr.pago !== null && permisos.anular && permisos.verMontos,
  };
}
