import { numeroONulo } from '@/modulos/core/utilidades/edicion';
import type { Propiedad } from '../../servicios/animales.api';
import type { AlcanceDeConteo, DatosDeLineaDeConteo, LineaDeConteo } from '../../servicios/conteos.api';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import { NOMBRES_DE_ESPECIE, type Especie } from '../especies';

/**
 * Lo que vale el potrero de una fila cuando se eligió «Sin potrero»: distinto de `null`, que es «todavía no se ha
 * elegido». Al servidor viaja como `null`.
 */
export const SIN_POTRERO = 'sin-potrero';

/** Una fila de lo contado tal como se escribe: las cabezas van como texto hasta que se guardan. */
export interface FilaDeConteo {
  /** Identifica la fila en pantalla; no viaja al servidor. */
  clave: number;
  /** El lote por cabezas que se cuenta; sin él, lo que se cuenta es por animal. */
  loteId?: string | null;
  parcelaId: string | null;
  especie: Especie;
  categoria: string | null;
  propiedad: Propiedad;
  cabezas: string;
}

/** Todo lo contado: por finca entera o por potrero («Sin potrero» es un corte más). */
export interface EdicionDeLineas {
  porPotrero: boolean;
  filas: FilaDeConteo[];
}

export const lineasVacias = (): EdicionDeLineas => ({ porPotrero: false, filas: [] });

/** Una fila nueva, que repite la especie y el potrero de la anterior para escribir de corrido. */
export function filaNueva(edicion: EdicionDeLineas, especie: Especie): FilaDeConteo {
  const ultima = edicion.filas[edicion.filas.length - 1];
  return {
    clave: Math.max(0, ...edicion.filas.map((fila) => fila.clave)) + 1,
    parcelaId: ultima?.parcelaId ?? null,
    especie: ultima?.especie ?? especie,
    categoria: null,
    propiedad: 'propio',
    cabezas: '',
  };
}

/** Lo ya contado en el servidor, listo para seguir editándolo. */
export function edicionDeLineas(lineas: readonly LineaDeConteo[], alcance: AlcanceDeConteo = 'finca'): EdicionDeLineas {
  const porPotrero = alcance === 'potrero';
  return {
    porPotrero,
    filas: lineas.map((linea, indice) => ({
      clave: indice + 1,
      ...(linea.loteId ? { loteId: linea.loteId } : {}),
      parcelaId: porPotrero && !linea.loteId ? (linea.parcelaId ?? SIN_POTRERO) : null,
      especie: linea.especie,
      categoria: linea.categoria,
      propiedad: linea.propiedad,
      cabezas: String(linea.cabezasContadas),
    })),
  };
}

const potreroQueViaja = (fila: FilaDeConteo, porPotrero: boolean): string | null =>
  porPotrero && !fila.loteId && fila.parcelaId !== SIN_POTRERO ? fila.parcelaId : null;

const cabezasDe = (fila: FilaDeConteo): number | null => {
  const numero = numeroONulo(fila.cabezas);
  return numero !== null && Number.isInteger(numero) && numero >= 0 ? numero : null;
};

/** La llave de un corte: dos filas con la misma llave el servidor las rechazaría. */
const llaveDe = (fila: FilaDeConteo, porPotrero: boolean): string =>
  [
    fila.loteId ?? '',
    porPotrero && !fila.loteId ? fila.parcelaId : '',
    fila.especie,
    fila.categoria,
    fila.propiedad,
  ].join('|');

/** Los lotes no llevan potrero. */
const faltaElPotrero = (fila: FilaDeConteo, porPotrero: boolean): boolean =>
  porPotrero && !fila.loteId && !fila.parcelaId;

/** Los errores por fila (`<clave>.<campo>`), con cómo corregirlos; vacío si todo está bien. */
export function erroresDeLineas(edicion: EdicionDeLineas): Record<string, string> {
  const errores: Record<string, string> = {};
  const vistas = new Set<string>();
  for (const fila of edicion.filas) {
    if (faltaElPotrero(fila, edicion.porPotrero))
      errores[`${fila.clave}.parcelaId`] = 'Elija el potrero, o «Sin potrero».';
    if (!fila.categoria) errores[`${fila.clave}.categoria`] = 'Elija la categoría.';
    if (cabezasDe(fila) === null)
      errores[`${fila.clave}.cabezas`] = 'Escriba cuántas cabezas, con números enteros (0 o más).';
    const llave = llaveDe(fila, edicion.porPotrero);
    if (fila.categoria && vistas.has(llave))
      errores[`${fila.clave}.categoria`] = 'Esta categoría ya está en otra fila: sume las cabezas en una sola.';
    vistas.add(llave);
  }
  return errores;
}

/** Cuántas cabezas suman las filas que ya tienen un número válido. */
export const totalDeCabezas = (edicion: EdicionDeLineas): number =>
  edicion.filas.reduce((suma, fila) => suma + (cabezasDe(fila) ?? 0), 0);

/** Lo que se manda al servidor; `null` si hay algo por corregir. En «finca entera» no viaja el potrero. */
export function datosDeLineas(edicion: EdicionDeLineas): DatosDeLineaDeConteo[] | null {
  if (Object.keys(erroresDeLineas(edicion)).length > 0) return null;
  return edicion.filas.map((fila) => ({
    ...(fila.loteId ? { loteId: fila.loteId } : {}),
    parcelaId: potreroQueViaja(fila, edicion.porPotrero),
    especie: fila.especie,
    categoria: fila.categoria as string,
    propiedad: fila.propiedad,
    cabezasContadas: cabezasDe(fila) as number,
  }));
}

/** Una frase para confirmar antes de cerrar: cuántas cabezas y en cuántos cortes. */
export function resumenDeLasLineas(lineas: readonly Pick<LineaDeConteo, 'cabezasContadas'>[]): string {
  const total = lineas.reduce((suma, linea) => suma + linea.cabezasContadas, 0);
  const cortes = lineas.length === 1 ? '1 corte' : `${lineas.length} cortes`;
  return `${total} ${total === 1 ? 'cabeza' : 'cabezas'} en ${cortes}`;
}

/** Cómo se lee un corte: «Vaca (Bovinos)»; con una sola especie habilitada, solo la categoría. */
export const rotuloDeCorte = (especie: Especie, categoria: string, variasEspecies: boolean): string =>
  variasEspecies ? `${nombreDeCategoria(categoria)} (${NOMBRES_DE_ESPECIE[especie]})` : nombreDeCategoria(categoria);
