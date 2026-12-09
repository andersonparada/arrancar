import type { VersionDePlantilla } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';

interface DatosDelAviso {
  /** La versión en que el formato o la chequera tiene fijada su base. */
  fijada: VersionDePlantilla;
  /** La última versión de esa base; `null` si ya no existe. */
  ultima: VersionDePlantilla | null;
  /** Hojas del ajuste fino que no tienen dónde aplicarse. */
  huerfanos: readonly string[];
}

/**
 * Los avisos que no bloquean (§13.6): hay una versión nueva con otros datos (una inactivación sola no avisa), soporte
 * retiró la base y el ajuste fino que ya no tiene dónde aplicarse. Se calculan al leer; nada se guarda.
 */
export function avisosDeLaBase({ fijada, ultima, huerfanos }: DatosDelAviso): string[] {
  const avisos: string[] = [];
  if (ultima?.activa && ultima.numero > fijada.numero && ultima.huella !== fijada.huella) {
    avisos.push(
      `Hay una versión nueva de la base de este formato. Su formato sigue con la versión ${fijada.numero}, que es la que se probó.`,
    );
  }
  if (ultima && !ultima.activa) {
    avisos.push('Soporte retiró esta base: puede seguir usándola, pero no se ofrece para formatos nuevos.');
  }
  if (huerfanos.length > 0) {
    avisos.push(`Este ajuste ya no tiene dónde aplicarse: ${huerfanos.join(', ')}. Quítelo.`);
  }
  return avisos;
}
