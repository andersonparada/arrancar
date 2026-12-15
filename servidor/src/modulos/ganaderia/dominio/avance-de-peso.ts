import { gananciaReciente, proyeccionALaMeta, type ProyeccionALaMeta, type PuntoDePeso } from './ganancia-diaria.js';

/** Cuántos pesajes recientes de cada animal o lote bastan para su último peso y su ganancia reciente. */
export const PESAJES_RECIENTES_POR_SERIE = 8;

const aDosDecimales = (valor: number): number => Math.round(valor * 100) / 100;

/** El último peso de una serie (ordenada por fecha) y la ganancia reciente; todo nulo si no hay pesajes. */
export interface UltimoPeso {
  fecha: string | null;
  pesoKg: number | null;
  gananciaDiariaKg: number | null;
}

export function ultimoPesoDe(puntos: readonly PuntoDePeso[]): UltimoPeso {
  const ultimo = puntos.at(-1);
  return {
    fecha: ultimo?.fecha ?? null,
    pesoKg: ultimo?.pesoKg ?? null,
    gananciaDiariaKg: gananciaReciente(puntos),
  };
}

/** Las metas de un plan de levante, como texto de la base. */
export interface MetasDeLevante {
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
}

/** El avance de un lote contra su plan: peso promedio y ganancia reales frente a las metas, y cuándo llegaría. */
export interface AvanceDeLote extends UltimoPeso {
  /** El peso promedio sobre la meta de peso, en porcentaje (puede pasar de 100); nulo sin meta o sin pesajes. */
  porcentajeDeLaMetaDePeso: number | null;
  /** La ganancia reciente sobre la meta de ganancia, en porcentaje; nulo sin meta o sin ganancia. */
  porcentajeDeLaMetaDeGanancia: number | null;
  proyeccion: ProyeccionALaMeta | null;
}

function porcentajeSobre(valor: number | null, meta: string | null): number | null {
  if (valor === null || meta === null || Number(meta) <= 0) return null;
  return aDosDecimales((valor / Number(meta)) * 100);
}

/** Calcula el avance del lote con sus pesajes (peso promedio por fecha, del más antiguo al más reciente). */
export function avanceDelLote(puntos: readonly PuntoDePeso[], metas: MetasDeLevante): AvanceDeLote {
  const ultimo = ultimoPesoDe(puntos);
  const actual = puntos.at(-1);
  return {
    ...ultimo,
    porcentajeDeLaMetaDePeso: porcentajeSobre(ultimo.pesoKg, metas.pesoMetaKg),
    porcentajeDeLaMetaDeGanancia: porcentajeSobre(ultimo.gananciaDiariaKg, metas.gdpMetaKg),
    proyeccion: actual
      ? proyeccionALaMeta({
          actual,
          gananciaKgPorDia: ultimo.gananciaDiariaKg,
          pesoMetaKg: metas.pesoMetaKg === null ? null : Number(metas.pesoMetaKg),
        })
      : null,
  };
}
