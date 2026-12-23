import { CostoInvalido } from './errores-de-costo.js';

const MOTIVO_MAXIMO = 300;

/** R-CT-ORI-d: lo descartado antes del inicio contable no entró a la puente con la apertura. */
export const AVISO_DE_DEVOLUCION_FUERA_DE_LA_PUENTE =
  'Esta línea se descartó antes del inicio de la contabilidad, por eso su costo no está en la puente de compras de ' +
  'activos. Si la capitaliza, pida al contador que lo revise.';

interface LineaDevuelta {
  descartadaEl: string;
  hoy: string;
  /** `null` sin Contabilidad activa o sin inicio. */
  inicioContable: string | null;
  /** La mayor entre la emisión del documento y el inicio de la empresa: la de su partida. */
  fechaDeEfecto: string;
}

/**
 * La línea quedó fuera de la puente: se descartó antes del inicio, hoy ya empezó la contabilidad y su documento es
 * anterior (con efecto posterior, su partida sí cargó la puente).
 */
export function quedoFueraDeLaPuente({ descartadaEl, hoy, inicioContable, fechaDeEfecto }: LineaDevuelta): boolean {
  if (!inicioContable) return false;
  return descartadaEl < inicioContable && hoy >= inicioContable && fechaDeEfecto < inicioContable;
}

/**
 * El motivo de descartar una línea (era gasto, suscripción, reparación…): obligatorio, recortado, hasta 300 letras.
 * @throws CostoInvalido si falta o es muy largo.
 */
export function motivoDeDescarteValido(motivo: string): string {
  const limpio = motivo.trim();
  if (!limpio) throw new CostoInvalido('Escriba por qué se descarta la línea.');
  if (limpio.length > MOTIVO_MAXIMO)
    throw new CostoInvalido(`El motivo no puede pasar de ${MOTIVO_MAXIMO} caracteres.`);
  return limpio;
}
