import { CondicionesDeCreditoInvalidas } from './errores.js';

export const DIAS_MAXIMOS_DE_CREDITO = 365;

/** El crédito que la empresa le da a un cliente (VU-P9: por empresa y no por cuenta). */
export interface CondicionesDeCredito {
  /** `null` es el plazo por omisión de la empresa y `0`, contado. */
  diasDeCredito: number | null;
  /** `null` es sin límite. */
  limiteCentavos: number | null;
}

/** Lo que vale para un cliente al que la empresa nunca le fijó condiciones. */
export const SIN_CONDICIONES: CondicionesDeCredito = { diasDeCredito: null, limiteCentavos: null };

/** Lo que cambia una edición: lo que no trae se queda como estaba. */
export type CambioDeCondiciones = Partial<CondicionesDeCredito>;

function exigirDiasValidos(dias: number | null | undefined): void {
  if (dias === null || dias === undefined) return;
  if (!Number.isInteger(dias) || dias < 0 || dias > DIAS_MAXIMOS_DE_CREDITO) {
    throw new CondicionesDeCreditoInvalidas(
      `Los días de crédito son un número entero de 0 a ${DIAS_MAXIMOS_DE_CREDITO}, o vacío para el plazo por omisión.`,
    );
  }
}

function exigirLimiteValido(limite: number | null | undefined): void {
  if (limite === null || limite === undefined) return;
  if (!Number.isInteger(limite) || limite <= 0) {
    throw new CondicionesDeCreditoInvalidas(
      'El límite de crédito debe ser mayor que cero, o vacío para no tener límite.',
    );
  }
}

/** @throws CondicionesDeCreditoInvalidas si los días no son enteros de 0 a 365 o el límite no es positivo. */
export function validarCambioDeCondiciones({ diasDeCredito, limiteCentavos }: CambioDeCondiciones): void {
  exigirDiasValidos(diasDeCredito);
  exigirLimiteValido(limiteCentavos);
}

/** El resultado de aplicar el cambio a lo que había. */
export const conCambio = (actuales: CondicionesDeCredito, cambio: CambioDeCondiciones): CondicionesDeCredito => ({
  ...actuales,
  ...cambio,
});
