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

/** El servidor lo dice cuando el mes no ha terminado y la empresa no deja pagarlo todavía. */
const MES_SIN_TERMINAR = 'isr_mes_sin_terminar';

/** Hay retenido, todavía sin pago, de un mes que ya se puede pagar. */
function hayQuePagar({ retenido, pago, avisos = [] }: IsrPorPagar): boolean {
  if (retenido === null || Number(retenido) <= 0 || pago !== null) return false;
  return !avisos.some(({ codigo }) => codigo === MES_SIN_TERMINAR);
}

type IsrPorPagar = Pick<IsrDelMes, 'retenido' | 'pago' | 'cifrasOcultas'> & Partial<Pick<IsrDelMes, 'avisos'>>;

/** Pagar el ISR del mes si hay retenido, no hay pago vigente y el mes ya se puede pagar; anular el pago vigente. */
export function accionesDelIsr(isr: IsrPorPagar, permisos: PermisosDeDeclaraciones): AccionesDelIsr {
  const actua = puedeActuarSobre(isr, permisos);
  return {
    pagar: hayQuePagar(isr) && permisos.pagar && actua && permisos.puedePagarConBancos,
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
