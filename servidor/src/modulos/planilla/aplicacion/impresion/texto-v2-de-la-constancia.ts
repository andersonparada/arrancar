import { NOTA_DEL_AVISO_V1 } from './texto-v1-de-la-constancia.js';

/*
 * Las palabras que la versión 2 de la constancia cambia respecto de la 1 (PL-8f): el sistema ya retiene los embargos y los
 * anticipos en el finiquito, así que la línea fija «retenga lo que ordena el juzgado» se quita y lo retenido consta en los
 * descuentos. La versión 1 queda congelada en `texto-v1-de-la-constancia.ts`; esta se congela cuando exista la 3.
 */

/** Lo que cada aviso de los descuentos del finiquito dice al trabajador. No se escribe «nada se adeuda»: el saldo es un dato. */
export const NOTA_DEL_AVISO_V2: Record<string, string> = {
  ...NOTA_DEL_AVISO_V1,
  embargo_activo_en_terminacion:
    'Hay una orden de embargo vigente: lo retenido consta en los descuentos de esta constancia y la terminación se informa al juzgado.',
  saldo_de_deuda_sin_cubrir:
    'Queda un saldo pendiente de un anticipo o deuda con el patrono que esta liquidación no alcanzó a cubrir; se informa como dato.',
  limite_de_voluntarios_sobre_el_tope:
    'Los descuentos voluntarios se limitaron al tope que fija la ley para el salario.',
};
