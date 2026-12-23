import { CostoInvalido } from './errores-de-costo.js';

const MOTIVO_MAXIMO = 300;

/** R-CT-ORI-d: lo que estaba descartado al armar la apertura no entró a la puente. */
export const AVISO_DE_DEVOLUCION_FUERA_DE_LA_PUENTE =
  'Esta línea estaba descartada cuando se armó la apertura de la contabilidad, por eso su costo no está en la puente ' +
  'de compras de activos. Si la capitaliza, pida al contador que lo revise.';

interface LineaDevuelta {
  descartadaEn: Date;
  /** `null` sin Contabilidad activa, sin inicio o con la apertura por armar (al armarla, la línea entra). */
  inicio: { fecha: string; aperturaArmadaEn: Date | null } | null;
  /** La mayor entre la emisión del documento y el inicio de la empresa: la de su partida. */
  fechaDeEfecto: string;
}

/**
 * La línea quedó fuera de la puente: ya estaba descartada al armar la apertura y su documento es anterior al inicio
 * contable (con efecto posterior, su partida sí cargó la puente).
 */
export function quedoFueraDeLaPuente({ descartadaEn, inicio, fechaDeEfecto }: LineaDevuelta): boolean {
  if (!inicio?.aperturaArmadaEn) return false;
  return descartadaEn < inicio.aperturaArmadaEn && fechaDeEfecto < inicio.fecha;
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
