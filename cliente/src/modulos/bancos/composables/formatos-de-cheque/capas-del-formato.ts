import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { ajustesDeFormato } from './ajustes-de-formato';

/**
 * Las tres capas de un formato (`docs/modulos/diseno-impresion-de-cheques.md` §13.2): la base de soporte (completa), el
 * ajuste de la cuenta y el ajuste fino de la chequera (los dos, solo la diferencia). Gana la más específica, hoja por
 * hoja. El servidor es quien resuelve y valida; esto lo repite para dibujar el editor y calcular lo que se guarda.
 */
export type Capa = 'base' | 'cuenta' | 'chequera';

export type Ajuste = Record<string, unknown>;

export interface AjustesPorCapa {
  cuenta: Ajuste;
  chequera: Ajuste;
}

type Objeto = Record<string, unknown>;

const PELIGROSAS = new Set(['__proto__', 'constructor', 'prototype']);

const esObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

const tieneLlave = (objeto: Objeto, llave: string): boolean => Object.prototype.hasOwnProperty.call(objeto, llave);

/** Una copia sin prototipo y sin las llaves peligrosas (lo que viene de `jsonb` no pasa por ningún filtro). */
function limpiar(valor: unknown): unknown {
  if (!esObjeto(valor)) return valor;
  const resultado: Objeto = Object.create(null) as Objeto;
  for (const [llave, interno] of Object.entries(valor)) {
    if (!PELIGROSAS.has(llave)) resultado[llave] = limpiar(interno);
  }
  return resultado;
}

/** Mezcla `ajuste` sobre `base`: los objetos hoja por hoja y lo demás se reemplaza. Sin prototipos. */
export function fundir(base: unknown, ajuste: unknown): unknown {
  if (!esObjeto(base) || !esObjeto(ajuste)) return limpiar(ajuste);
  const resultado = limpiar(base) as Objeto;
  for (const [llave, valor] of Object.entries(ajuste)) {
    if (!PELIGROSAS.has(llave)) resultado[llave] = fundir(base[llave], valor);
  }
  return resultado;
}

/**
 * El formato de la capa de la cuenta: la base con el ajuste de la cuenta encima. Si el ajuste cambia el modo de la
 * fecha, la fecha del ajuste (completa) reemplaza a la de la base en vez de mezclarse.
 */
export function formatoDeLaCuenta(base: FormatoDeCheque, ajusteDeCuenta: Ajuste): FormatoDeCheque {
  const { fecha, ...resto } = ajusteDeCuenta;
  const cambiaElModo = esObjeto(fecha) && fecha.modo !== undefined && fecha.modo !== base.fecha.modo;
  const mezclado = fundir(base, cambiaElModo ? resto : ajusteDeCuenta) as Objeto;
  if (cambiaElModo) mezclado.fecha = limpiar(fecha);
  return mezclado as unknown as FormatoDeCheque;
}

/** Las hojas (rutas como `beneficiario.xMm`) de un ajuste; un `null` o un valor suelto es una hoja. */
export function hojasDelAjuste(ajuste: unknown, prefijo = ''): string[] {
  if (!esObjeto(ajuste)) return prefijo ? [prefijo] : [];
  return Object.entries(ajuste).flatMap(([llave, valor]) => {
    const ruta = prefijo ? `${prefijo}.${llave}` : llave;
    return esObjeto(valor) && Object.keys(valor).length > 0 ? hojasDelAjuste(valor, ruta) : [ruta];
  });
}

interface Resultado {
  formato: Objeto;
  huerfanas: string[];
}

/** Una hoja suelta del ajuste se aplica si la capa de abajo la tiene (`tamanoPt` basta con que exista el campo). */
function existeLaHoja(actual: unknown, valor: unknown, llave: string): boolean {
  if (actual === null || esObjeto(valor) || esObjeto(actual)) return false;
  return actual !== undefined || llave === 'tamanoPt';
}

/** Una hoja de la chequera existe si la capa de abajo la tiene y no es `null`; `tamanoPt` vale si existe el campo. */
function aplicarSoloLoExistente(base: Objeto, ajuste: Objeto, destino: { ruta: string; salida: Resultado }): Objeto {
  const resultado = limpiar(base) as Objeto;
  for (const [llave, valor] of Object.entries(ajuste)) {
    if (PELIGROSAS.has(llave)) continue;
    const ruta = destino.ruta ? `${destino.ruta}.${llave}` : llave;
    const actual = base[llave];
    if (esObjeto(actual) && esObjeto(valor)) {
      resultado[llave] = aplicarSoloLoExistente(actual, valor, { ruta, salida: destino.salida });
    } else if (existeLaHoja(actual, valor, llave)) {
      resultado[llave] = limpiar(valor);
    } else {
      destino.salida.huerfanas.push(...hojasDelAjuste(valor, ruta));
    }
  }
  return resultado;
}

/**
 * El formato final (base + cuenta + chequera) y los ajustes huérfanos de la chequera: hojas que ya no existen o que la
 * cuenta apagó (`null`). Una huérfana no se aplica ni falla; el editor ofrece quitarla.
 */
export function resolverFormato(
  base: FormatoDeCheque,
  ajustes: AjustesPorCapa,
): { formato: FormatoDeCheque; huerfanas: string[] } {
  const deLaCuenta = formatoDeLaCuenta(base, ajustes.cuenta) as unknown as Objeto;
  const salida: Resultado = { formato: deLaCuenta, huerfanas: [] };
  const formato = aplicarSoloLoExistente(deLaCuenta, ajustes.chequera, { ruta: '', salida });
  return { formato: formato as unknown as FormatoDeCheque, huerfanas: salida.huerfanas };
}

/** ¿El ajuste trae esa hoja? Un campo entero puesto por la capa también cuenta para cada una de sus hojas. */
function tieneLaHoja(ajuste: Ajuste, ruta: string): boolean {
  let actual: unknown = ajuste;
  for (const parte of ruta.split('.')) {
    if (!esObjeto(actual) || !tieneLlave(actual, parte)) return false;
    actual = actual[parte];
  }
  return true;
}

/** De qué capa sale la hoja: la más específica que la trae; si ninguna, la base. */
export function capaDeLaHoja(ruta: string, ajustes: AjustesPorCapa): Capa {
  if (tieneLaHoja(ajustes.chequera, ruta)) return 'chequera';
  return tieneLaHoja(ajustes.cuenta, ruta) ? 'cuenta' : 'base';
}

const ORDEN_DE_CAPAS: Capa[] = ['base', 'cuenta', 'chequera'];
const MEDIDAS_DE_POSICION = ['xMm', 'yMm', 'anchoMm'];

/** De qué capa sale la posición de un campo: la más específica entre su izquierda, su arriba y su ancho. */
export function capaDeLaPosicion(clave: string, ajustes: AjustesPorCapa): Capa {
  const capas = MEDIDAS_DE_POSICION.map((medida) => capaDeLaHoja(`${clave}.${medida}`, ajustes));
  return capas.reduce(
    (mayor, capa) => (ORDEN_DE_CAPAS.indexOf(capa) > ORDEN_DE_CAPAS.indexOf(mayor) ? capa : mayor),
    'base',
  );
}

/** El formato de la capa de abajo de la que se edita (para el «fantasma» y para calcular lo que se guarda); la base no tiene. */
export function formatoDeAbajo(base: FormatoDeCheque, capa: Capa, ajusteDeCuenta: Ajuste): FormatoDeCheque | null {
  if (capa === 'base') return null;
  return capa === 'cuenta' ? base : formatoDeLaCuenta(base, ajusteDeCuenta);
}

/** Quita una hoja (o un campo entero, si la ruta es de un objeto) del ajuste: vuelve a seguir a la capa de abajo. */
export function quitarHoja(ajuste: Ajuste, ruta: string): Ajuste {
  const [primera, ...resto] = ruta.split('.') as [string, ...string[]];
  if (!tieneLlave(ajuste, primera)) return ajuste;
  const { [primera]: interno, ...demas } = ajuste;
  if (resto.length === 0) return demas;
  if (!esObjeto(interno)) return ajuste;
  const quedan = quitarHoja(interno, resto.join('.'));
  if (quedan === interno) return ajuste;
  return Object.keys(quedan).length === 0 ? demas : { ...demas, [primera]: quedan };
}

const MEDIDAS_QUE_AJUSTA_LA_CHEQUERA = new Set(['xMm', 'yMm', 'anchoMm', 'tamanoPt']);
const FUERA_DEL_AJUSTE_FINO = new Set(['papel', 'letra', 'comprobante']);

/** Deja solo posiciones: el ajuste fino no cambia la forma (papel, modo de la fecha, `visible`, `preimpreso`…). */
function soloPosiciones(ajuste: Objeto, existente: Objeto): Objeto {
  const resultado: Objeto = {};
  for (const [llave, valor] of Object.entries(ajuste)) {
    const actual = existente[llave];
    if (esObjeto(valor) && esObjeto(actual)) {
      const interno = soloPosiciones(valor, actual);
      if (Object.keys(interno).length > 0) resultado[llave] = interno;
    } else if (typeof valor === 'number' && MEDIDAS_QUE_AJUSTA_LA_CHEQUERA.has(llave)) {
      resultado[llave] = valor;
    }
  }
  return resultado;
}

/** El ajuste de la cuenta a guardar: solo lo que difiere de la base. */
export const ajusteDeCuentaAGuardar = (base: FormatoDeCheque, editado: FormatoDeCheque): Ajuste =>
  ajustesDeFormato(base, editado);

/**
 * El ajuste fino a guardar: solo posiciones, de campos que existen y solo lo que difiere de la capa de abajo
 * (base + cuenta). Un valor igual al de abajo no se guarda: ese campo sigue a la capa de abajo.
 */
export function ajusteDeChequeraAGuardar(deAbajo: FormatoDeCheque, editado: FormatoDeCheque): Ajuste {
  const diferencias = ajustesDeFormato(deAbajo, editado);
  const permitido = Object.fromEntries(
    Object.entries(diferencias).filter(([llave]) => !FUERA_DEL_AJUSTE_FINO.has(llave)),
  );
  return soloPosiciones(permitido, deAbajo as unknown as Objeto);
}

export interface Fantasma {
  xMm: number;
  yMm: number;
  anchoMm: number;
}

/** Dónde estaba el campo en la capa de abajo, si el campo se movió; `null` si sigue en el mismo lugar. */
export function fantasmaDelCampo(actual: Fantasma | null, deAbajo: Fantasma | null): Fantasma | null {
  if (!actual || !deAbajo) return null;
  const igual = actual.xMm === deAbajo.xMm && actual.yMm === deAbajo.yMm && actual.anchoMm === deAbajo.anchoMm;
  return igual ? null : { xMm: deAbajo.xMm, yMm: deAbajo.yMm, anchoMm: deAbajo.anchoMm };
}
