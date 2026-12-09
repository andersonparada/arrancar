import { ChequeraInvalida } from './chequera-invalida.js';
import type { ClaveDePlantilla } from './formatos-de-cheque/clave-de-plantilla.js';
import type { PruebaConfirmada } from './prueba-confirmada.js';

/** Cómo se imprime: un formato guardado o una base de la instalación (o ninguno). */
export interface FormatoDeLaChequera {
  formatoDeChequeId: string | null;
  plantillaDeCheque: ClaveDePlantilla | null;
}

/** Lo que la chequera guarda de su formato: la versión de la base directa, su ajuste fino y su prueba. */
export interface AjusteFinoDeLaChequera {
  /** Solo con `plantillaDeCheque`: la fija el servidor (S-5), nunca el cuerpo. */
  versionDePlantilla: number | null;
  /** Solo posiciones (§13.5), la salida del esquema estricto; `{}` si no tiene. */
  ajusteDeFormato: Record<string, unknown>;
  huellaProbada: string | null;
  probadoPor: string | null;
  probadoEn: Date | null;
}

export type EstadoDelFormato = FormatoDeLaChequera & AjusteFinoDeLaChequera;

const SIN_PRUEBA = { huellaProbada: null, probadoPor: null, probadoEn: null } as const;

/** @throws ChequeraInvalida si pide un formato y una base a la vez, o una base sin versión. */
export function conFormatoAsignado(
  estado: EstadoDelFormato,
  { formatoDeChequeId, plantillaDeCheque }: FormatoDeLaChequera,
  versionDePlantilla: number | null,
): EstadoDelFormato {
  if (formatoDeChequeId && plantillaDeCheque) {
    throw new ChequeraInvalida('Elija un formato o una plantilla de fábrica, no los dos.');
  }
  if (plantillaDeCheque && versionDePlantilla === null) {
    throw new ChequeraInvalida('Falta la versión de la plantilla de fábrica.');
  }
  const version = plantillaDeCheque ? versionDePlantilla : null;
  return { ...estado, formatoDeChequeId, plantillaDeCheque, versionDePlantilla: version };
}

/** El ajuste fino se calculó contra otro papel: se vacía y la prueba hecha con él ya no sirve. */
export function sinAjusteFino(estado: EstadoDelFormato): EstadoDelFormato {
  return { ...estado, ajusteDeFormato: {}, ...SIN_PRUEBA };
}

/** @throws ChequeraInvalida si la chequera no usa una base directa. */
export function enOtraVersion(estado: EstadoDelFormato, version: number): EstadoDelFormato {
  if (!estado.plantillaDeCheque) throw new ChequeraInvalida('La chequera no usa una plantilla de fábrica.');
  return { ...estado, versionDePlantilla: version };
}

export function conPruebaConfirmada(estado: EstadoDelFormato, prueba: PruebaConfirmada): EstadoDelFormato {
  return { ...estado, huellaProbada: prueba.huella, probadoPor: prueba.por, probadoEn: prueba.cuando };
}
