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

/** Lo que cada especie sabe hacer, como el catálogo del servidor (que es quien valida). */
interface RasgosDeEspecie {
  /** Se registra animal por animal; las aves, solo por cabezas. */
  porAnimal: boolean;
  /** El sistema lleva sus servicios, diagnósticos y partos. */
  reproduccion: boolean;
  /** Sus crías se anotan una por una, como animales (no en camada). */
  porCria: boolean;
  ordeno: boolean;
  pastoreo: boolean;
  /** Pare camada: el parto y el destete son de la camada entera y los lechones van a un lote. */
  camadas?: boolean;
}

const RUMIANTE = { porAnimal: true, reproduccion: true, porCria: true, ordeno: true, pastoreo: true };
const DE_TRABAJO = { porAnimal: true, reproduccion: true, porCria: true, ordeno: false, pastoreo: true };

const RASGOS: Record<Especie, RasgosDeEspecie> = {
  bovino: RUMIANTE,
  bubalino: RUMIANTE,
  porcino: { porAnimal: true, reproduccion: true, porCria: false, ordeno: false, pastoreo: false, camadas: true },
  ovino: RUMIANTE,
  caprino: RUMIANTE,
  ave: { porAnimal: false, reproduccion: false, porCria: false, ordeno: false, pastoreo: false },
  equino: DE_TRABAJO,
  asnal: DE_TRABAJO,
  mular: { ...DE_TRABAJO, reproduccion: false, porCria: false },
};

export const tiene = (especie: Especie, rasgo: keyof RasgosDeEspecie): boolean => RASGOS[especie][rasgo] === true;

/** Si alguna de las especies tiene el rasgo: con eso se ofrece (o no) lo que solo sirve para él. */
export const algunaTiene = (especies: readonly Especie[], rasgo: keyof RasgosDeEspecie): boolean =>
  especies.some((especie) => tiene(especie, rasgo));

export const conRasgo = (especies: readonly Especie[], rasgo: keyof RasgosDeEspecie): Especie[] =>
  especies.filter((especie) => tiene(especie, rasgo));

/** Lo que todavía no se lleva de una especie, para decirlo donde se registra; vacío si no hay nada que avisar. */
const PENDIENTE: Partial<Record<Especie, string>> = {
  ave: 'Todavía no se lleva la producción de huevos; lo que se aplique a gallinas de postura sí pide sus días de retiro de huevos.',
};

export const avisoDeEspecie = (especie: Especie): string => PENDIENTE[especie] ?? '';

/** Lo que se dice donde se lleva un lote: en cerdos, que los partos se anotan en la cerda, no en el lote. */
export const avisoDeLote = (especie: Especie): string =>
  especie === 'porcino'
    ? 'Para llevar los partos de sus cerdas, registre cada una como animal; este lote es para los lechones y los demás cerdos.'
    : avisoDeEspecie(especie);
