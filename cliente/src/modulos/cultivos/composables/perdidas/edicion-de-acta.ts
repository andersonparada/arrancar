import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DeclaracionDeActa, Perdida, SoporteDePerdida } from '../../servicios/perdidas.api';
import { numeroDePerdida } from './detalles-de-perdida';
import { opcionesDeSoporte, SOPORTES_DE_PERDIDA } from './opciones-de-perdida';

/** Lo escrito en la ventana del acta de una pérdida. */
export interface EdicionDeActa {
  abierta: boolean;
  perdida: Perdida | null;
  archivo: File | null;
  /** `null` deja el soporte que la pérdida ya tiene. */
  soporte: Exclude<SoporteDePerdida, 'ninguno'> | null;
  referencia: string;
}

/** La ventana recién abierta para una pérdida (o cerrada, sin ella). */
export const actaNueva = (perdida: Perdida | null = null): EdicionDeActa => ({
  abierta: perdida !== null,
  perdida,
  archivo: null,
  soporte: null,
  referencia: '',
});

/** Sin acta ni denuncia: nada o solo el informe de un técnico. */
const sinActa = (soporte: SoporteDePerdida): boolean => soporte === 'ninguno' || soporte === 'informe_tecnico';

/** Qué es el archivo. Con acta o denuncia ya declarada no se ofrece bajar a informe técnico: el servidor no lo admite. */
export function opcionesDeSoporteDelActa(actual: SoporteDePerdida) {
  const declarables = opcionesDeSoporte().flatMap(({ valor, texto }) => {
    const soporte = valor as Exclude<EdicionDeActa['soporte'], null> | 'ninguno';
    return soporte !== 'ninguno' && (sinActa(actual) || !sinActa(soporte)) ? [{ valor: soporte, texto }] : [];
  });
  const dejar =
    actual === 'ninguno' ? 'Solo una foto u otro papel' : `No cambiar (sigue como ${SOPORTES_DE_PERDIDA[actual]})`;
  return [{ valor: null as EdicionDeActa['soporte'], texto: dejar }, ...declarables];
}

/** Cómo corregir el archivo elegido, o `null` si ya se puede subir. */
export const problemaDelActa = (archivo: File | null): string | null =>
  archivo ? problemaDelDocumento(archivo, PDF_O_FOTO) : 'Elija el PDF o tome la foto del documento.';

/** Lo que se manda junto al archivo; la referencia en blanco conserva la que había. */
export function declaracionDelActa({ soporte, referencia }: EdicionDeActa): DeclaracionDeActa {
  const escrita = textoONulo(referencia);
  return { ...(soporte ? { soporte } : {}), ...(escrita ? { referencia: escrita } : {}) };
}

/** Lo que va a pasar al guardar, en palabras del operador. */
export function resumenDelActa({ perdida, soporte }: EdicionDeActa): string {
  if (!perdida) return '';
  const frases = [`El documento queda en la pérdida ${numeroDePerdida(perdida)}.`];
  if (perdida.tieneActa)
    frases.push('Reemplaza al que se ve ahora; el anterior no se borra, queda guardado como respaldo.');
  else frases.push('Después se puede reemplazar, pero no quitar.');
  if (sinActa(perdida.soporte) && soporte && !sinActa(soporte))
    frases.push(
      'La pérdida pasa a tener acta o denuncia; si la contabilidad separa las pérdidas sin acta, se reclasifica con fecha de hoy.',
    );
  return frases.join(' ');
}
