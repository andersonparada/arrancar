import { cabezasQueEstuvieron, porcentajeDeMortalidad } from './base-de-mortalidad.js';
import { categoriasDe } from './categorias.js';
import type { CorteDeCabezas, MovimientoDeCabezas } from './cabezas-del-hato.js';
import type { Propiedad } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Las muertes de una categoría (por causa, o todas con `causa` nula) contra las cabezas que estaban o entraron. */
export interface FilaDeMortalidad {
  especie: Especie;
  categoria: string;
  /** Nula en la fila que suma todas las causas de la categoría. */
  causa: string | null;
  muertes: number;
  /** Las cabezas que había al empezar el período más las que entraron en él. */
  cabezasQueEstuvieron: number;
  /** Las muertes sobre esas cabezas (`porcentajeDeMortalidad`); nulo si no hubo cabezas. */
  porcentaje: number | null;
}

export interface GrupoDeMortalidad {
  propiedad: Propiedad;
  filas: FilaDeMortalidad[];
  totalDeMuertes: number;
}

const ORDEN_DE_PROPIEDAD: readonly Propiedad[] = ['propio', 'en_sociedad', 'de_tercero'];

interface Entrada {
  inicial: readonly CorteDeCabezas[];
  movimientos: readonly MovimientoDeCabezas[];
}

const llave = (corte: { propiedad: Propiedad; especie: Especie; categoria: string }): string =>
  `${corte.propiedad}|${corte.especie}|${corte.categoria}`;

function sumarPor<T extends { cabezas: number }>(filas: readonly T[], clave: (fila: T) => string): Map<string, number> {
  const sumas = new Map<string, number>();
  for (const fila of filas) sumas.set(clave(fila), (sumas.get(clave(fila)) ?? 0) + fila.cabezas);
  return sumas;
}

const CAUSA_SIN_DATO = 'sin_causa';

/** Las filas de una categoría: el total y luego cada causa, de la que más muertes causó a la que menos. */
function filasDeLaCategoria(
  { especie, categoria }: { especie: Especie; categoria: string },
  datos: { porCausa: Map<string, number>; cabezas: number },
): FilaDeMortalidad[] {
  const muertes = [...datos.porCausa.values()].reduce((suma, valor) => suma + valor, 0);
  const base = { especie, categoria, cabezasQueEstuvieron: datos.cabezas };
  const causas = [...datos.porCausa.entries()].sort((a, b) => b[1] - a[1]);
  return [
    { ...base, causa: null, muertes, porcentaje: porcentajeDeMortalidad(muertes, datos.cabezas) },
    ...causas.map(([causa, cuantas]) => ({
      ...base,
      causa,
      muertes: cuantas,
      porcentaje: porcentajeDeMortalidad(cuantas, datos.cabezas),
    })),
  ];
}

/** Las muertes de cada corte (propiedad, especie y categoría) por causa. */
function muertesPorCausa(movimientos: readonly MovimientoDeCabezas[]): Map<string, Map<string, number>> {
  const causas = new Map<string, Map<string, number>>();
  for (const muerte of movimientos.filter((m) => m.tipo === 'muerte')) {
    const porCausa = causas.get(llave(muerte)) ?? new Map<string, number>();
    const causa = muerte.causa ?? CAUSA_SIN_DATO;
    causas.set(llave(muerte), porCausa.set(causa, (porCausa.get(causa) ?? 0) + muerte.cabezas));
  }
  return causas;
}

function movimientosPorCorte(movimientos: readonly MovimientoDeCabezas[]): Map<string, MovimientoDeCabezas[]> {
  const cortes = new Map<string, MovimientoDeCabezas[]>();
  for (const movimiento of movimientos)
    cortes.set(llave(movimiento), [...(cortes.get(llave(movimiento)) ?? []), movimiento]);
  return cortes;
}

function filasPorPropiedad({ inicial, movimientos }: Entrada): Map<Propiedad, FilaDeMortalidad[]> {
  const alInicio = sumarPor(inicial, llave);
  const porCorte = movimientosPorCorte(movimientos);
  const grupos = new Map<Propiedad, FilaDeMortalidad[]>();
  for (const [clave, porCausa] of muertesPorCausa(movimientos)) {
    const [propiedad, especie, categoria] = clave.split('|') as [Propiedad, Especie, string];
    const cabezas = cabezasQueEstuvieron(alInicio.get(clave) ?? 0, porCorte.get(clave) ?? []);
    const filas = filasDeLaCategoria({ especie, categoria }, { porCausa, cabezas });
    grupos.set(propiedad, [...(grupos.get(propiedad) ?? []), ...filas]);
  }
  return grupos;
}

/** La mortalidad por categoría y causa sobre las cabezas que estaban o entraron (§13), separando lo propio de lo ajeno. */
export function armarMortalidad(entrada: Entrada): GrupoDeMortalidad[] {
  const grupos = filasPorPropiedad(entrada);
  return ORDEN_DE_PROPIEDAD.filter((propiedad) => grupos.has(propiedad)).map((propiedad) => {
    const filas = ordenadasPorCategoria(grupos.get(propiedad) ?? []);
    const totalDeMuertes = filas.filter((fila) => fila.causa === null).reduce((suma, fila) => suma + fila.muertes, 0);
    return { propiedad, filas, totalDeMuertes };
  });
}

/** Por especie y categoría, con el total de cada una antes de sus causas. */
function ordenadasPorCategoria(filas: FilaDeMortalidad[]): FilaDeMortalidad[] {
  const indice = (fila: FilaDeMortalidad): number => categoriasDe(fila.especie).indexOf(fila.categoria);
  const posicion = new Map(filas.map((fila, i) => [fila, i]));
  return [...filas].sort(
    (a, b) =>
      a.especie.localeCompare(b.especie) || indice(a) - indice(b) || (posicion.get(a) ?? 0) - (posicion.get(b) ?? 0),
  );
}
