/**
 * Catálogo cerrado de especies de Ganadería (`docs/modulos/diseno-ganaderia.md` §22.2). El comportamiento de cada
 * especie es código, no datos de la empresa: de aquí salen los `check` de la base y los parámetros por omisión.
 * Los valores agronómicos son los típicos de la literatura y la empresa puede cambiarlos por configuración.
 */
export const ESPECIES = [
  'bovino',
  'bubalino',
  'porcino',
  'ovino',
  'caprino',
  'ave',
  'equino',
  'asnal',
  'mular',
] as const;

export type Especie = (typeof ESPECIES)[number];

/** Las especies que el sistema sabe manejar y que una empresa puede habilitar. */
export const ESPECIES_MANEJADAS = ESPECIES;

/** Las que maneja la empresa que no ha cambiado su configuración. */
export const ESPECIES_POR_OMISION = ['bovino', 'bubalino'] as const satisfies readonly Especie[];

/** `individual`: cada animal es una fila; `mixta`: madres y verracos por animal, crías por lote; `por_lote`: nunca por animal. */
export type Manejo = 'individual' | 'mixta' | 'por_lote';

export type Produccion = 'leche' | 'carne' | 'crias' | 'lana' | 'huevos' | 'trabajo';

/** Parámetros numéricos que la configuración puede cambiar por especie. */
export interface ParametrosDeEspecie {
  diasDeGestacion: number | null;
  diasDeDestete: number | null;
  diasMinimosEntrePartos: number | null;
  diasParaDiagnostico: number | null;
  diasAntesDelPartoParaSecar: number | null;
  mesesHembraDeReemplazo: number | null;
  mesesMachoReproductor: number | null;
  /** Edad desde la que es adulto aunque no haya parido (caballos, burros y mulas). */
  mesesDeAdulto: number | null;
}

export interface DefinicionDeEspecie extends ParametrosDeEspecie {
  clave: Especie;
  nombre: string;
  manejo: Manejo;
  produce: readonly Produccion[];
  /** Si el sistema lleva su reproducción (servicios, diagnósticos, partos). */
  seReproduce: boolean;
  /** Si tiene lactancia que se ordeña. */
  ordena: boolean;
  seEsquila: boolean;
  seHierraElCasco: boolean;
  pastorea: boolean;
  criasMaximasPorParto: number | null;
  /** Dónde viven las crías al nacer: una fila por animal o en un lote. */
  destinoDeLasCrias: 'individual' | 'lote';
}

const SIN_PARAMETROS: ParametrosDeEspecie = {
  diasDeGestacion: null,
  diasDeDestete: null,
  diasMinimosEntrePartos: null,
  diasParaDiagnostico: null,
  diasAntesDelPartoParaSecar: null,
  mesesHembraDeReemplazo: null,
  mesesMachoReproductor: null,
  mesesDeAdulto: null,
};

const BASE = {
  manejo: 'individual',
  seReproduce: true,
  ordena: false,
  seEsquila: false,
  seHierraElCasco: false,
  pastorea: true,
  destinoDeLasCrias: 'individual',
  ...SIN_PARAMETROS,
} as const;

const BOVINOS = { ...BASE, ordena: true, produce: ['leche', 'carne', 'crias'] } as const;

/** Las nueve especies, con lo que cada una sabe hacer y sus parámetros por omisión. */
export const CATALOGO_DE_ESPECIES: Readonly<Record<Especie, DefinicionDeEspecie>> = {
  bovino: {
    ...BOVINOS,
    clave: 'bovino',
    nombre: 'Bovinos',
    diasDeGestacion: 283,
    diasDeDestete: 240,
    diasMinimosEntrePartos: 280,
    diasParaDiagnostico: 45,
    diasAntesDelPartoParaSecar: 60,
    mesesHembraDeReemplazo: 15,
    mesesMachoReproductor: 24,
    criasMaximasPorParto: 4,
  },
  bubalino: {
    ...BOVINOS,
    clave: 'bubalino',
    nombre: 'Búfalos',
    diasDeGestacion: 310,
    diasDeDestete: 240,
    diasMinimosEntrePartos: 300,
    diasParaDiagnostico: 45,
    diasAntesDelPartoParaSecar: 60,
    mesesHembraDeReemplazo: 18,
    mesesMachoReproductor: 30,
    criasMaximasPorParto: 2,
  },
  porcino: {
    ...BASE,
    clave: 'porcino',
    nombre: 'Cerdos',
    manejo: 'mixta',
    produce: ['carne', 'crias'],
    pastorea: false,
    destinoDeLasCrias: 'lote',
    diasDeGestacion: 114,
    diasDeDestete: 21,
    diasMinimosEntrePartos: 135,
    diasParaDiagnostico: 25,
    criasMaximasPorParto: 25,
  },
  ovino: {
    ...BASE,
    clave: 'ovino',
    nombre: 'Ovejas',
    produce: ['carne', 'lana', 'leche', 'crias'],
    ordena: true,
    seEsquila: true,
    diasDeGestacion: 150,
    diasDeDestete: 75,
    mesesMachoReproductor: 12,
    criasMaximasPorParto: 5,
  },
  caprino: {
    ...BASE,
    clave: 'caprino',
    nombre: 'Cabras',
    produce: ['leche', 'carne', 'crias'],
    ordena: true,
    diasDeGestacion: 150,
    diasDeDestete: 75,
    diasAntesDelPartoParaSecar: 60,
    mesesMachoReproductor: 12,
    criasMaximasPorParto: 5,
  },
  ave: {
    ...BASE,
    clave: 'ave',
    nombre: 'Aves de corral',
    manejo: 'por_lote',
    produce: ['carne', 'huevos'],
    seReproduce: false,
    pastorea: false,
    criasMaximasPorParto: null,
  },
  equino: {
    ...BASE,
    clave: 'equino',
    nombre: 'Caballos',
    produce: ['trabajo'],
    seHierraElCasco: true,
    diasDeGestacion: 340,
    diasDeDestete: 180,
    mesesDeAdulto: 36,
    criasMaximasPorParto: 2,
  },
  asnal: {
    ...BASE,
    clave: 'asnal',
    nombre: 'Burros',
    produce: ['trabajo'],
    seHierraElCasco: true,
    diasDeGestacion: 365,
    diasDeDestete: 180,
    mesesDeAdulto: 36,
    criasMaximasPorParto: 2,
  },
  mular: {
    ...BASE,
    clave: 'mular',
    nombre: 'Mulas y machos',
    produce: ['trabajo'],
    seReproduce: false,
    seHierraElCasco: true,
    mesesDeAdulto: 36,
    criasMaximasPorParto: null,
  },
};

export const esEspecie = (valor: string): valor is Especie => (ESPECIES as readonly string[]).includes(valor);

/** Si sus animales se registran uno por uno; las aves solo se llevan por cabezas en un lote. */
export const seLlevaPorAnimal = (especie: Especie): boolean => CATALOGO_DE_ESPECIES[especie].manejo !== 'por_lote';

/** Se reproduce en el sistema pero sus crías van a un lote (las camadas de cerda): todavía no se lleva. */
export const reproduccionPendiente = (especie: Especie): boolean =>
  CATALOGO_DE_ESPECIES[especie].destinoDeLasCrias === 'lote';

export const MENSAJE_DE_REPRODUCCION_PENDIENTE =
  'La reproducción de cerdas (servicio, parto y camada) todavía no se lleva. Anote los lechones que nacen en su lote por cabezas.';
