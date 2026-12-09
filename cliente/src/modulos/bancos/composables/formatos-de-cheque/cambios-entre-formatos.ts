import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { leerCampo } from './campos-del-formato';
import { aUnDecimal } from './limites-del-papel';
import { lugaresDelEditor } from './lugares-del-editor';

/** Un cambio que verá el operador antes de adoptar una versión nueva de la base. */
export interface CambioDeFormato {
  clave: string;
  /** Qué cambió, en una frase: «Beneficiario: pasa de 25 a 26 mm desde la izquierda». */
  texto: string;
}

interface Medidas {
  xMm: number;
  yMm: number;
  anchoMm: number;
  tamanoPt?: number;
}

const MEDIDAS: { medida: keyof Medidas; texto: string }[] = [
  { medida: 'xMm', texto: 'desde la izquierda' },
  { medida: 'yMm', texto: 'desde arriba' },
  { medida: 'anchoMm', texto: 'de ancho' },
];

const enMm = (valor: number): string => String(aUnDecimal(valor));
const letraComoTexto = (valor: number | undefined): string =>
  valor === undefined ? 'la del formato' : `${aUnDecimal(valor)} pt`;

function cambiosDelCampo(etiqueta: string, antes: Medidas, despues: Medidas): string[] {
  const deLaPosicion = MEDIDAS.filter(({ medida }) => antes[medida] !== despues[medida]).map(
    ({ medida, texto }) =>
      `${etiqueta}: pasa de ${enMm(antes[medida] as number)} a ${enMm(despues[medida] as number)} mm ${texto}`,
  );
  if (antes.tamanoPt === despues.tamanoPt) return deLaPosicion;
  const letra = `${etiqueta}: la letra pasa de ${letraComoTexto(antes.tamanoPt)} a ${letraComoTexto(despues.tamanoPt)}`;
  return [...deLaPosicion, letra];
}

function cambiosDelPapel(antes: FormatoDeCheque, despues: FormatoDeCheque): string[] {
  const igual = antes.papel.anchoMm === despues.papel.anchoMm && antes.papel.altoMm === despues.papel.altoMm;
  if (igual) return [];
  const medidas = (formato: FormatoDeCheque) => `${formato.papel.anchoMm} × ${formato.papel.altoMm} mm`;
  return [`Papel: pasa de ${medidas(antes)} a ${medidas(despues)}`];
}

/**
 * Lo que cambia al pasar de un formato resuelto a otro (el mismo con la versión nueva de la base), campo por campo y
 * en el orden de la lista. Un campo que aparece o desaparece también se cuenta.
 */
export function cambiosEntreFormatos(antes: FormatoDeCheque, despues: FormatoDeCheque): CambioDeFormato[] {
  const delPapel = cambiosDelPapel(antes, despues).map((texto) => ({ clave: 'papel', texto }));
  const lugares = lugaresDelEditor(despues).flatMap((lugar): CambioDeFormato[] => {
    const anterior = leerCampo(antes, lugar.clave);
    const nuevo = leerCampo(despues, lugar.clave);
    if (!anterior && !nuevo) return [];
    if (!anterior || !nuevo) {
      return [{ clave: lugar.clave, texto: `${lugar.etiqueta}: ${nuevo ? 'ahora se usa' : 'ya no se usa'}` }];
    }
    return cambiosDelCampo(lugar.etiqueta, anterior, nuevo).map((texto) => ({ clave: lugar.clave, texto }));
  });
  return [...delPapel, ...lugares];
}
