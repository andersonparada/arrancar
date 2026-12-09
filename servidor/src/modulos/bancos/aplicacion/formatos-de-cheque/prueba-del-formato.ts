/** Lo que hace falta para saber si un formato resuelto está probado y, si no, por qué (`diseno-impresion-de-cheques.md` §13.6). */
export interface DatosDeLaPrueba {
  /** La huella del formato resuelto con las tres capas: es lo que se imprime. */
  huella: string;
  /** Si el formato es uno de la cuenta (y no una base directa de la chequera). */
  esFormatoDeLaCuenta: boolean;
  tieneAjusteFino: boolean;
  /** Cómo se nombra la chequera en el aviso: `serie A`. */
  descripcionDeLaChequera: string;
  versionDeBase: number;
  /** La huella probada del formato de la cuenta (base + cuenta); `null` si nunca se probó. */
  huellaProbadaDelFormato: string | null;
  /** La huella probada en la propia chequera. */
  huellaProbadaDeLaChequera: string | null;
  /** Lo que habrían dado las otras versiones de la base con las mismas capas de encima. */
  huellasDeOtrasVersiones: readonly string[];
}

export interface ResultadoDeLaPrueba {
  probado: boolean;
  /** Por qué no: el primero que aplique. `null` si está probado. */
  motivo: string | null;
}

/** Con ajuste fino solo vale la prueba de la chequera; sin él, la del formato o la de la chequera. */
function referenciaDeLaPrueba(datos: DatosDeLaPrueba): string | null {
  if (datos.tieneAjusteFino) return datos.huellaProbadaDeLaChequera;
  return datos.huellaProbadaDelFormato ?? datos.huellaProbadaDeLaChequera;
}

function motivoDeCambio(datos: DatosDeLaPrueba, referencia: string): string {
  if (datos.huellasDeOtrasVersiones.includes(referencia)) {
    return `Adoptó la versión ${datos.versionDeBase} de la base después de la prueba.`;
  }
  if (datos.tieneAjusteFino || !datos.esFormatoDeLaCuenta) {
    return `El ajuste de la chequera ${datos.descripcionDeLaChequera} cambió después de su prueba.`;
  }
  return 'El formato de la cuenta cambió después de su prueba.';
}

/**
 * Un formato resuelto está probado si su huella es la guardada donde se probó (la del formato de la cuenta o la de la
 * chequera). Así cualquier cambio de cualquier capa lo deja sin probar y deshacerlo recupera la prueba.
 */
export function estadoDeLaPrueba(datos: DatosDeLaPrueba): ResultadoDeLaPrueba {
  const { huella, huellaProbadaDelFormato, huellaProbadaDeLaChequera } = datos;
  if (huella === huellaProbadaDelFormato || huella === huellaProbadaDeLaChequera) {
    return { probado: true, motivo: null };
  }
  const referencia = referenciaDeLaPrueba(datos);
  const motivo =
    referencia === null ? 'Nunca se hizo la prueba de alineación de este formato.' : motivoDeCambio(datos, referencia);
  return { probado: false, motivo };
}
