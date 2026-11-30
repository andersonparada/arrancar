import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Dónde va una fila de la bandeja de DTE emitidos. */
export const ESTADOS_DE_DTE = ['pendiente', 'registrado', 'descartado', 'bloqueado'] as const;
export type EstadoDeDte = (typeof ESTADOS_DE_DTE)[number];

/**
 * Por qué una fila queda bloqueada: su DTE ya está en otra empresa de la cuenta, es anterior a la fecha de inicio de la
 * empresa (va como saldo inicial), o es una factura especial que la empresa emitió como compradora (es una compra).
 */
export const MOTIVOS_DE_BLOQUEO = [
  'registrado_en_otra_empresa',
  'anterior_a_la_fecha_de_inicio',
  'factura_especial_de_compra',
] as const;
export type MotivoDeBloqueo = (typeof MOTIVOS_DE_BLOQUEO)[number];

/** El estado del DTE en la SAT, tal como llegó en el archivo. */
export type EstadoDeDteEnLaSat = 'vigente' | 'anulado';

/**
 * Los cambios de estado permitidos:
 * - `pendiente` se registra, se descarta o se bloquea.
 * - `registrado` solo vuelve a `pendiente` (se anuló o eliminó su documento por error).
 * - `descartado` se restaura a `pendiente` o se registra (el usuario decidió registrarlo).
 * - `bloqueado` se libera a `pendiente`, se descarta o se registra.
 */
const TRANSICIONES: Record<EstadoDeDte, readonly EstadoDeDte[]> = {
  pendiente: ['registrado', 'descartado', 'bloqueado'],
  registrado: ['pendiente'],
  descartado: ['pendiente', 'registrado'],
  bloqueado: ['pendiente', 'registrado', 'descartado'],
};

/** El DTE no puede pasar de un estado de la bandeja al otro. */
export class TransicionDeDteInvalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'transicion_de_dte_invalida';

  constructor(desde: EstadoDeDte, hacia: EstadoDeDte) {
    super(`Un DTE ${desde} no puede pasar a ${hacia}.`);
  }
}

export function transicionValida(desde: EstadoDeDte, hacia: EstadoDeDte): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/** @throws TransicionDeDteInvalida si el cambio no está permitido. */
export function exigirTransicion(desde: EstadoDeDte, hacia: EstadoDeDte): void {
  if (!transicionValida(desde, hacia)) throw new TransicionDeDteInvalida(desde, hacia);
}
