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

/** Estimaciones de práctica (peso medio de la etapa, no norma): el último pesaje siempre manda. */
const OVINOS: PesosPorCategoria = {
  cordera: 10,
  borrega: 24,
  oveja: 35,
  cordero: 11,
  borrego: 27,
  capon: 38,
  carnero: 48,
};

const CAPRINOS: PesosPorCategoria = {
  cabrita: 10,
  cabra_de_reemplazo: 25,
  cabra: 40,
  cabrito: 11,
  macho_joven: 28,
  castrado: 42,
  macho_cabrio: 55,
};

const EQUINOS: PesosPorCategoria = { potranca: 170, yegua: 280, potro: 180, caballo: 300, semental: 330 };
const ASNALES: PesosPorCategoria = { cria_de_burro: 80, burra: 145, burro: 150, garanon: 180 };
const MULARES: PesosPorCategoria = { muleto: 140, mula: 250, macho_mular: 260 };

/**
 * Peso típico en kilos de cada categoría (`docs/modulos/diseno-ganaderia.md` §22.2): se usa para la carga animal
 * cuando el animal no tiene pesaje. Cerdos y aves no pastorean y no lo necesitan.
 */
export const PESOS_TIPICOS_KG: Readonly<Partial<Record<Especie, PesosPorCategoria>>> = {
  bovino: BOVINOS,
  bubalino: BUBALINOS,
  ovino: OVINOS,
  caprino: CAPRINOS,
  equino: EQUINOS,
  asnal: ASNALES,
  mular: MULARES,
};

/** El peso típico de la categoría, o nulo si el catálogo aún no lo conoce. */
export const pesoTipicoKg = (especie: Especie, categoria: string): number | null =>
  PESOS_TIPICOS_KG[especie]?.[categoria] ?? null;
