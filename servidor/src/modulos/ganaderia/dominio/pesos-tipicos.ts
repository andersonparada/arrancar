import type { Especie } from './especies.js';

type PesosPorCategoria = Readonly<Record<string, number>>;

const BOVINOS: PesosPorCategoria = {
  ternera: 120,
  destete_hembra: 180,
  novilla: 300,
  vaca: 450,
  ternero: 120,
  destete_macho: 200,
  torete: 350,
  novillo: 400,
  toro: 600,
};

const BUBALINOS: PesosPorCategoria = {
  ternera: 140,
  destete_hembra: 200,
  novilla: 350,
  vaca: 500,
  ternero: 140,
  destete_macho: 220,
  torete: 400,
  novillo: 450,
  toro: 700,
};

/**
 * Peso típico en kilos de cada categoría (`docs/modulos/diseno-ganaderia.md` §22.2): se usa para la carga animal
 * cuando el animal no tiene pesaje. Las especies de la fase 2 llegan con sus categorías, en el paso de cada una.
 */
export const PESOS_TIPICOS_KG: Readonly<Partial<Record<Especie, PesosPorCategoria>>> = {
  bovino: BOVINOS,
  bubalino: BUBALINOS,
};

/** El peso típico de la categoría, o nulo si el catálogo aún no lo conoce. */
export const pesoTipicoKg = (especie: Especie, categoria: string): number | null =>
  PESOS_TIPICOS_KG[especie]?.[categoria] ?? null;
