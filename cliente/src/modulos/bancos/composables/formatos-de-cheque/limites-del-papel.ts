import type { CampoAlineable, FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { entradasDelFormato, leerCampo } from './campos-del-formato';

/** Milímetros que mide un punto tipográfico. */
const MM_POR_PUNTO = 0.3528;
const INTERLINEADO = 1.2;
const TOLERANCIA = 1e-6;

export type LadoDelPapel = 'izquierda' | 'derecha' | 'arriba' | 'abajo';

export interface CampoFueraDelPapel {
  clave: string;
  etiqueta: string;
  lados: LadoDelPapel[];
}

export interface LimitesDeLaPosicion {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface LugarDelPapel {
  clave: string;
  etiqueta: string;
}

/** Un decimal, la precisión de las medidas escritas (P-13.5). */
export const aUnDecimal = (mm: number): number => Math.round(mm * 10) / 10;

export const CLAVE_SEGUNDA_LINEA = 'montoEnLetras.segundaLinea';

/** El alto de un renglón del campo: `tamanoPt × 0,3528 × 1,2` mm. La segunda línea de las letras usa la letra del primero. */
export function altoDelCampoMm(formato: FormatoDeCheque, clave: string): number {
  const propio = clave === CLAVE_SEGUNDA_LINEA ? formato.montoEnLetras : leerCampo(formato, clave);
  const tamano = propio?.tamanoPt ?? formato.letra.tamanoPt;
  return tamano * MM_POR_PUNTO * INTERLINEADO;
}

/**
 * Entre qué valores puede estar `xMm` y `yMm` del campo para que, con el desplazamiento, quede dentro del papel
 * (`0 ≤ x` siempre, porque el servidor no acepta posiciones negativas; `x + ancho ≤ papel.ancho`, `0 ≤ y`, `y + alto ≤ papel.alto`). Si el campo no cabe, manda el borde de
 * arriba a la izquierda.
 */
export function limitesDeLaPosicion(formato: FormatoDeCheque, clave: string): LimitesDeLaPosicion | null {
  const campo = leerCampo(formato, clave);
  if (!campo) return null;
  const { papel, desplazamiento } = formato;
  const xMin = Math.max(0, -desplazamiento.xMm);
  const yMin = Math.max(0, -desplazamiento.yMm);
  return {
    xMin,
    yMin,
    xMax: Math.max(xMin, papel.anchoMm - desplazamiento.xMm - campo.anchoMm),
    yMax: Math.max(yMin, papel.altoMm - desplazamiento.yMm - altoDelCampoMm(formato, clave)),
  };
}

/** Lleva `valor` al rango; los topes se ajustan a un decimal hacia dentro para que el campo quede dentro del papel. */
export const toparEn = (valor: number, minimo: number, maximo: number): number =>
  Math.max(Math.ceil(minimo * 10 - TOLERANCIA) / 10, Math.min(Math.floor(maximo * 10 + TOLERANCIA) / 10, valor)) + 0;

/** Los lados del papel por los que se sale el campo (vacío si cabe). */
export function ladosFueraDelPapel(formato: FormatoDeCheque, clave: string): LadoDelPapel[] {
  const campo = leerCampo(formato, clave);
  if (!campo) return [];
  const { papel, desplazamiento } = formato;
  const x = campo.xMm + desplazamiento.xMm;
  const y = campo.yMm + desplazamiento.yMm;
  const lados: LadoDelPapel[] = [];
  if (x < -TOLERANCIA || campo.xMm < -TOLERANCIA) lados.push('izquierda');
  if (x + campo.anchoMm > papel.anchoMm + TOLERANCIA) lados.push('derecha');
  if (y < -TOLERANCIA || campo.yMm < -TOLERANCIA) lados.push('arriba');
  if (y + altoDelCampoMm(formato, clave) > papel.altoMm + TOLERANCIA) lados.push('abajo');
  return lados;
}

const esVisible = (campo: CampoAlineable | null): campo is CampoAlineable => !!campo && campo.visible !== false;

/** Los lugares del formato que se imprimen: los que existen y son visibles (la segunda línea de las letras incluida). */
export function lugaresVisibles(formato: FormatoDeCheque): LugarDelPapel[] {
  const lugares = entradasDelFormato(formato)
    .filter((entrada) => esVisible(leerCampo(formato, entrada.clave)))
    .map(({ clave, etiqueta }) => ({ clave, etiqueta }));
  if (formato.montoEnLetras.segundaLinea) {
    lugares.push({ clave: CLAVE_SEGUNDA_LINEA, etiqueta: 'Monto en letras (segundo renglón)' });
  }
  return lugares;
}

/**
 * Los campos visibles que se salen del papel. Se revisa solo al guardar (y al escribir una medida), nunca al leer: un
 * formato guardado antes no se vuelve «dañado».
 */
export function camposFueraDelPapel(formato: FormatoDeCheque): CampoFueraDelPapel[] {
  return lugaresVisibles(formato)
    .map(({ clave, etiqueta }) => ({ clave, etiqueta, lados: ladosFueraDelPapel(formato, clave) }))
    .filter((fuera) => fuera.lados.length > 0);
}

interface Caja {
  izquierda: number;
  derecha: number;
  arriba: number;
  abajo: number;
}

function cajaDelCampo(formato: FormatoDeCheque, clave: string): Caja | null {
  const campo = leerCampo(formato, clave);
  if (!campo) return null;
  const izquierda = campo.xMm + formato.desplazamiento.xMm;
  const arriba = campo.yMm + formato.desplazamiento.yMm;
  return { izquierda, derecha: izquierda + campo.anchoMm, arriba, abajo: arriba + altoDelCampoMm(formato, clave) };
}

const seEncimanCajas = (a: Caja, b: Caja): boolean =>
  a.izquierda < b.derecha - TOLERANCIA &&
  b.izquierda < a.derecha - TOLERANCIA &&
  a.arriba < b.abajo - TOLERANCIA &&
  b.arriba < a.abajo - TOLERANCIA;

/** Una leyenda preimpresa no se imprime (ya viene en el formulario) y no estorba a nadie. */
const seImprime = (formato: FormatoDeCheque, clave: string): boolean =>
  (leerCampo(formato, clave) as { preimpreso?: boolean } | null)?.preimpreso !== true;

/** Los pares de campos que se enciman: es un aviso, no un bloqueo (un talón puede ir pegado al cheque). */
export function camposEncimados(formato: FormatoDeCheque): [LugarDelPapel, LugarDelPapel][] {
  const lugares = lugaresVisibles(formato).filter((lugar) => seImprime(formato, lugar.clave));
  const pares: [LugarDelPapel, LugarDelPapel][] = [];
  lugares.forEach((primero, indice) => {
    const cajaA = cajaDelCampo(formato, primero.clave);
    for (const segundo of lugares.slice(indice + 1)) {
      const cajaB = cajaDelCampo(formato, segundo.clave);
      if (cajaA && cajaB && seEncimanCajas(cajaA, cajaB)) pares.push([primero, segundo]);
    }
  });
  return pares;
}
