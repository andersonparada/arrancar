import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDeForma } from './datos-de-labor.js';
import { FormaDeLaborInvalida } from './errores-de-labor.js';

const MAXIMOS = { variante: 40, unidad: 30, medida: 60 } as const;

function textos(datos: DatosDeForma): DatosDeForma {
  const limpio = { ...datos };
  for (const campo of ['variante', 'unidad', 'medida'] as const) {
    const texto = datos[campo]?.trim() || null;
    if (texto !== null && texto.length > MAXIMOS[campo]) {
      throw new FormaDeLaborInvalida(`El campo «${campo}» admite hasta ${MAXIMOS[campo]} letras.`);
    }
    limpio[campo] = texto;
  }
  return limpio;
}

/** La unidad y el precio propio son del destajo; lo demás de destajo, solo suyo. */
function exigirLoDelDestajo(datos: DatosDeForma): void {
  const esDestajo = datos.forma === 'destajo';
  if (esDestajo !== (datos.unidad !== null)) {
    throw new FormaDeLaborInvalida('La unidad se escribe en las labores a destajo, y solo en ellas.');
  }
  if (esDestajo && datos.usaJornalDeLaPersona) {
    throw new FormaDeLaborInvalida('A destajo no se paga el jornal de la persona: lleva precio.');
  }
  if (!esDestajo && (datos.seSumaAlDia || datos.cantidadPropuesta !== 'por_persona')) {
    throw new FormaDeLaborInvalida('Sumarse al día y el total del grupo son solo de las labores a destajo.');
  }
}

function exigirMedida({ forma, medida }: DatosDeForma): void {
  if (medida !== null && forma !== 'dia') {
    throw new FormaDeLaborInvalida('La medida de la tarea es solo de las labores por día.');
  }
}

function exigirArea({ forma, m2PorUnidad }: DatosDeForma): void {
  if (m2PorUnidad === null) return;
  if (forma !== 'destajo' || aCentavos(Number(m2PorUnidad).toFixed(2)) <= 0) {
    throw new FormaDeLaborInvalida('El área por unidad es mayor que cero y solo de las labores a destajo.');
  }
}

/** Revisa una forma de pago y la devuelve con los textos recortados. @throws FormaDeLaborInvalida */
export function validarDatosDeForma(datos: DatosDeForma): DatosDeForma {
  const limpio = textos(datos);
  exigirLoDelDestajo(limpio);
  exigirMedida(limpio);
  exigirArea(limpio);
  return limpio;
}
