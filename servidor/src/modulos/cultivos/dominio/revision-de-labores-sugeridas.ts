import type { LaborSugerida } from './labores-sugeridas.js';

export type EstadoDeLaborSugerida = 'nueva' | 'ofrecer_unidad' | 'ya_existe';

/** Una labor de la lista, comparada con el catálogo de la empresa. */
export interface LaborRevisada {
  nombre: string;
  rubro: string;
  /** Nulo: la empresa no tiene ese rubro activo y la labor no se puede agregar. */
  rubroId: string | null;
  tipoDeLaborId: string | null;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  unidadSugerida: string | null;
  marcada: boolean;
  estado: EstadoDeLaborSugerida;
}

/** Lo que se necesita saber del catálogo de la empresa. */
export interface CatalogoDeLabores {
  tipos: readonly { id: string; nombre: string; activo: boolean; unidadSugerida: string | null }[];
  rubros: readonly { id: string; nombre: string; activo: boolean }[];
  conGanado: boolean;
}

/** Como la base compara los nombres: sin mayúsculas, acentos ni espacios repetidos. */
export const nombreComparable = (nombre: string): string =>
  nombre.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();

const conNombre = <T extends { nombre: string }>(registros: readonly T[], nombre: string): T | undefined =>
  registros.find((registro) => nombreComparable(registro.nombre) === nombreComparable(nombre));

function estadoDe(sugerida: LaborSugerida, existente: CatalogoDeLabores['tipos'][number] | undefined) {
  if (!existente) return 'nueva';
  const sinUnidad = existente.activo && !existente.unidadSugerida;
  return sugerida.unidad && sinUnidad ? 'ofrecer_unidad' : 'ya_existe';
}

/** Lo que la lista dice de la labor, completo: lo que no trae, no lo tiene. */
const datosDe = ({ nombre, rubro, aplicaInsumos = false, esCosecha = false, unidad }: LaborSugerida) => ({
  nombre,
  rubro,
  aplicaInsumos,
  esCosecha,
  unidadSugerida: unidad ?? null,
});

function revisar(sugerida: LaborSugerida, { tipos, rubros }: CatalogoDeLabores): LaborRevisada {
  const existente = conNombre(tipos, sugerida.nombre);
  const rubro = conNombre(rubros, sugerida.rubro);
  const rubroId = rubro?.activo ? rubro.id : null;
  const estado = estadoDe(sugerida, existente);
  // Lo que toca a una labor que ya existe nunca viene marcado.
  const marcada = estado === 'nueva' && rubroId !== null && !sugerida.sinMarcar;
  return { ...datosDe(sugerida), rubroId, tipoDeLaborId: existente?.id ?? null, marcada, estado };
}

/** Las labores de una lista que se le pueden enseñar a la empresa. */
export function revisarLabores(sugeridas: readonly LaborSugerida[], catalogo: CatalogoDeLabores): LaborRevisada[] {
  return sugeridas
    .filter((sugerida) => catalogo.conGanado || !sugerida.deGanado)
    .filter((sugerida) => !sugerida.soloSiExiste || conNombre(catalogo.tipos, sugerida.nombre))
    .map((sugerida) => revisar(sugerida, catalogo));
}
