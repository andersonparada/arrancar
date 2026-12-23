import type { AvisoDeDeclaracion, Declaracion, IsrDelMes } from '../../servicios/declaraciones.tipos';
import { CODIGO_DE_ALCANCE_PARCIAL } from './textos-de-declaraciones';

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

/** Actuar exige ver los montos y ver la empresa entera: sin las cifras no hay ninguna acción. */
const puedeActuarSobre = (registro: { cifrasOcultas: boolean }, permisos: PermisosDeDeclaraciones): boolean =>
  permisos.verMontos && !registro.cifrasOcultas;

export interface AccionesDeDeclaracion {
  presentar: boolean;
  pagar: boolean;
  anular: boolean;
}

/** Qué botones lleva la ficha de una declaración según su estado y los permisos de quien la mira. */
export function accionesDeLaDeclaracion(
  declaracion: Pick<Declaracion, 'estado' | 'cifrasOcultas'>,
  permisos: PermisosDeDeclaraciones,
): AccionesDeDeclaracion {
  const { estado } = declaracion;
  const actua = puedeActuarSobre(declaracion, permisos);
  return {
    presentar: estado === 'preparada' && permisos.presentar && actua,
    pagar: estado === 'presentada' && permisos.pagar && actua && permisos.puedePagarConBancos,
    anular: estado !== 'anulada' && permisos.anular && actua,
  };
}

export interface AccionesDelIsr {
  pagar: boolean;
  anular: boolean;
}

/** Pagar el ISR del mes si hay retenido y no hay pago vigente; anular el pago vigente. */
export function accionesDelIsr(
  isr: Pick<IsrDelMes, 'retenido' | 'pago' | 'cifrasOcultas'>,
  permisos: PermisosDeDeclaraciones,
): AccionesDelIsr {
  const actua = puedeActuarSobre(isr, permisos);
  const retiene = isr.retenido !== null && Number(isr.retenido) > 0;
  return {
    pagar: retiene && isr.pago === null && permisos.pagar && actua && permisos.puedePagarConBancos,
    anular: isr.pago !== null && permisos.anular && actua,
  };
}

/**
 * Si quien mira ve solo una parte de la empresa: lo dice la nota de los avisos, aunque todavía no haya declaraciones,
 * o cualquiera de las que ya hay.
 */
export function veSoloUnaParte(
  avisos: readonly Pick<AvisoDeDeclaracion, 'codigo'>[],
  declaraciones: readonly Pick<Declaracion, 'cifrasOcultas'>[],
): boolean {
  return avisos.some((a) => a.codigo === CODIGO_DE_ALCANCE_PARCIAL) || declaraciones.some((d) => d.cifrasOcultas);
}
