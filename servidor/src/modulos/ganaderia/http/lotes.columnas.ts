import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import { ESPECIES_MANEJADAS, type Especie } from '../dominio/especies.js';
import { admiteCabezas } from '../dominio/manejo-de-lote.js';

const ESPECIES: Readonly<Partial<Record<Especie, string>>> = {
  bovino: 'Bovinos',
  bubalino: 'Búfalos',
  ovino: 'Ovejas',
  caprino: 'Cabras',
  equino: 'Caballos',
  asnal: 'Burros',
  mular: 'Mulas y machos',
  porcino: 'Cerdos',
  ave: 'Aves',
};

const MANEJOS = { por_animal: 'Por animal', por_cabezas: 'Por cabezas' };

const PROPIEDADES = { propio: 'Propio', de_tercero: 'De tercero', en_sociedad: 'En sociedad' };

/** Solo las ve quien puede tener lotes por cabezas. */
const columnasDeCabezas: Columna[] = [
  { clave: 'manejo', titulo: 'Manejo', requerido: false, tipo: 'lista', opciones: MANEJOS },
  { clave: 'propiedad', titulo: 'Propiedad', requerido: false, tipo: 'lista', opciones: PROPIEDADES },
  { clave: 'lineaGenetica', titulo: 'Línea genética', requerido: false, tipo: 'texto' },
];

const FINALIDADES = {
  levante: 'Levante',
  engorde: 'Engorde',
  cria: 'Cría',
  ordeno: 'Ordeño',
  reemplazo: 'Reemplazo',
  descarte: 'Descarte',
  otro: 'Otro',
};

interface OpcionesDeReferencias {
  fincas: () => Promise<OpcionDeReferencia[]>;
}

const columnaDeEspecie = (especies: readonly Especie[]): Columna => ({
  clave: 'especie',
  titulo: 'Especie',
  requerido: true,
  tipo: 'lista',
  opciones: Object.fromEntries(especies.map((especie) => [especie, ESPECIES[especie] ?? especie])),
});

/** «Postura» solo se ofrece a quien maneja aves. */
const columnaDeFinalidad = (especies: readonly Especie[]): Columna => ({
  clave: 'finalidad',
  titulo: 'Finalidad',
  requerido: true,
  tipo: 'lista',
  opciones: especies.includes('ave') ? { ...FINALIDADES, postura: 'Postura' } : FINALIDADES,
});

/**
 * Las columnas del Excel de los lotes: código, nombre, finca, finalidad y metas. La finca se escribe por su nombre o
 * su código y solo se encuentran las que el operador ve.
 */
export const columnasDeLotes = (
  { fincas }: OpcionesDeReferencias,
  especies: readonly Especie[] = ESPECIES_MANEJADAS,
  deLaEmpresa: readonly Especie[] = especies,
): Columna[] => [
  { clave: 'codigo', titulo: 'Código', requerido: true, tipo: 'texto' },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'localidadId',
    titulo: 'Finca',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    tambienPorCodigo: true,
    opciones: fincas,
  },
  columnaDeEspecie(especies),
  columnaDeFinalidad(especies),
  { clave: 'fechaDeInicio', titulo: 'Fecha de inicio', requerido: true, tipo: 'fecha' },
  { clave: 'pesoMetaKg', titulo: 'Peso meta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'gdpMetaKg', titulo: 'Ganancia diaria meta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'fechaObjetivo', titulo: 'Fecha objetivo', requerido: false, tipo: 'fecha' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
  ...(admiteCabezas(deLaEmpresa) ? columnasDeCabezas : []),
];
