/** Las especies del catálogo de Ganadería (`docs/modulos/diseno-ganaderia.md` §22.2), con su nombre en plural. */
export const NOMBRES_DE_ESPECIE = {
  bovino: 'Bovinos',
  bubalino: 'Búfalos',
  porcino: 'Cerdos',
  ovino: 'Ovejas',
  caprino: 'Cabras',
  ave: 'Aves',
  equino: 'Caballos',
  asnal: 'Burros',
  mular: 'Mulas y machos',
} as const;

export type Especie = keyof typeof NOMBRES_DE_ESPECIE;

/** Lo que vale mientras la sesión no traiga la configuración (la primera fase maneja bovinos y búfalos). */
export const ESPECIES_POR_OMISION: Especie[] = ['bovino', 'bubalino'];

const ORDEN = Object.keys(NOMBRES_DE_ESPECIE) as Especie[];

/**
 * Las especies que se ofrecen al registrar: las habilitadas por la empresa y, al editar, también las que el registro
 * ya tiene (así una especie que se deshabilitó después no desaparece ni se pierde al guardar). Sin repetidas y en el
 * orden del catálogo.
 */
export function especiesParaElegir(habilitadas: readonly Especie[], actuales: readonly Especie[] = []): Especie[] {
  const juntas = new Set<Especie>([...habilitadas, ...actuales]);
  return ORDEN.filter((especie) => juntas.has(especie));
}

/** Las opciones de un selector de especie, en el orden del catálogo. */
export function opcionesDeEspecie(habilitadas: readonly Especie[], actual?: Especie): Record<Especie, string> {
  const opciones: Partial<Record<Especie, string>> = {};
  for (const especie of especiesParaElegir(habilitadas, actual ? [actual] : [])) {
    opciones[especie] = NOMBRES_DE_ESPECIE[especie];
  }
  return opciones as Record<Especie, string>;
}

/** Los nombres de varias especies en una línea («Bovinos, Búfalos»), o «Sin especies» si no hay ninguna. */
export function nombresDeEspecies(especies: readonly Especie[]): string {
  if (!especies.length) return 'Sin especies';
  return especiesParaElegir([], especies)
    .map((especie) => NOMBRES_DE_ESPECIE[especie])
    .join(', ');
}

/** Marca o desmarca una especie sin tocar las demás; el resultado queda en el orden del catálogo. */
export function conEspecie(actuales: readonly Especie[], especie: Especie, marcada: boolean): Especie[] {
  const sin = actuales.filter((otra) => otra !== especie);
  return especiesParaElegir([], marcada ? [...sin, especie] : sin);
}

/** Caballos, burros y mulas se reconocen por su nombre o por su arete. */
export const seLlamaPorNombre = (especie: Especie): boolean => ['equino', 'asnal', 'mular'].includes(especie);
