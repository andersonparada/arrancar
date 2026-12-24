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
  /** Con `perdidas.anular` declara actas y reemplaza; solo con `perdidas.crear`, el primer documento. */
  puedeAnular: boolean;
}

/** Lo que el usuario puede hacer con las pérdidas. */
export interface PermisosDelActa {
  crear: boolean;
  anular: boolean;
}

/** Sin documento basta con registrar pérdidas; reemplazarlo pide anularlas; la anulada no recibe otro. */
export const puedeSubirActa = ({ estado, tieneActa }: Perdida, { crear, anular }: PermisosDelActa): boolean =>
  estado === 'vigente' && (anular || (crear && !tieneActa));

/** La ventana recién abierta para una pérdida (o cerrada, sin ella). */
export const actaNueva = (perdida: Perdida | null = null, puedeAnular = false): EdicionDeActa => ({
  puedeAnular,
  abierta: perdida !== null,
  perdida,
  archivo: null,
  soporte: null,
  referencia: '',
});

/** Sin acta ni denuncia: nada o solo el informe de un técnico. */
const sinActa = (soporte: SoporteDePerdida): boolean => soporte === 'ninguno' || soporte === 'informe_tecnico';

/**
 * Qué es el archivo. Con acta o denuncia ya declarada no se ofrece bajar a informe técnico (el servidor no lo admite), y
 * sin poder anular solo lo que no cambia la contabilidad: dejar el soporte o poner el informe donde no había nada.
 */
export function opcionesDeSoporteDelActa(actual: SoporteDePerdida, puedeAnular: boolean) {
  const admitido = (soporte: SoporteDePerdida): boolean =>
    puedeAnular ? sinActa(actual) || !sinActa(soporte) : soporte === 'informe_tecnico' && actual === 'ninguno';
  const declarables = opcionesDeSoporte().flatMap(({ valor, texto }) => {
    const soporte = valor as Exclude<EdicionDeActa['soporte'], null> | 'ninguno';
    return soporte !== 'ninguno' && admitido(soporte) ? [{ valor: soporte, texto }] : [];
  });
  const dejar =
    actual === 'ninguno' ? 'Solo una foto u otro papel' : `No cambiar (sigue como ${SOPORTES_DE_PERDIDA[actual]})`;
  return [{ valor: null as EdicionDeActa['soporte'], texto: dejar }, ...declarables];
}

/** La referencia ya escrita solo la cambia quien puede anular. */
export const puedeEscribirReferencia = ({ perdida, puedeAnular }: EdicionDeActa): boolean =>
  puedeAnular || !perdida?.referenciaDelSoporte;

/** Cómo corregir el archivo elegido, o `null` si ya se puede subir. */
export const problemaDelActa = (archivo: File | null): string | null =>
  archivo ? problemaDelDocumento(archivo, PDF_O_FOTO) : 'Elija el PDF o tome la foto del documento.';

/** Lo que se manda junto al archivo; la referencia en blanco conserva la que había. */
export function declaracionDelActa({ soporte, referencia }: EdicionDeActa): DeclaracionDeActa {
  const escrita = textoONulo(referencia);
  return { ...(soporte ? { soporte } : {}), ...(escrita ? { referencia: escrita } : {}) };
}

/** Si lo declarado deja con acta o denuncia a la pérdida que no la tenía. */
const ganaActa = ({ perdida, soporte }: EdicionDeActa): boolean =>
  !!perdida && !!soporte && sinActa(perdida.soporte) && !sinActa(soporte);

/** Lo que conviene saber antes de elegir el archivo y el documento. */
export function ayudasDelActa({ soporte }: EdicionDeActa): string[] {
  const ayudas = ['Si ya tiene el acta, suba un solo PDF con el acta, las fotos y el informe.'];
  if (soporte && !sinActa(soporte)) ayudas.push('Revise qué documento es: después no se puede bajar a “sin acta”.');
  return ayudas;
}

/** La contabilidad y el ISR de un acta que llega después; la deducción es del año de la pérdida. */
function avisosDeLaNuevaActa({ fecha }: Perdida, hoy: string): string[] {
  const anio = fecha.slice(0, 4);
  const efecto =
    anio < hoy.slice(0, 4)
      ? `La pérdida es de ${anio}: avise a su contador, que revisa si debe rectificar la declaración de ese año. Si el gasto quedó en la contabilidad de ese año, la de este año no cambia.`
      : 'La pérdida pasa a tener acta o denuncia. Si la contabilidad separa las pérdidas sin acta, el gasto se reclasifica en este año.';
  return [efecto, 'Un acta hecha después puede no servir para el ISR. Consulte a su contador.'];
}

/** Lo que va a pasar al guardar, en palabras del operador; `hoy` en formato `aaaa-mm-dd`. */
export function resumenDelActa(edicion: EdicionDeActa, hoy: string): string[] {
  const { perdida } = edicion;
  if (!perdida) return [];
  const destino = `El documento queda en la pérdida ${numeroDePerdida(perdida)}.`;
  const despues = perdida.tieneActa
    ? 'Reemplaza al que se ve ahora; el anterior no se borra, queda guardado como respaldo.'
    : 'Después se puede reemplazar, pero no quitar.';
  return [`${destino} ${despues}`, ...(ganaActa(edicion) ? avisosDeLaNuevaActa(perdida, hoy) : [])];
}
