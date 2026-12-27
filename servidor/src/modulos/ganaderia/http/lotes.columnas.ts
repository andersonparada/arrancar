import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import { ESPECIES_MANEJADAS, type Especie } from '../dominio/especies.js';

const ESPECIES: Readonly<Partial<Record<Especie, string>>> = {
  bovino: 'Bovinos',
  bubalino: 'Búfalos',
  ovino: 'Ovejas',
  caprino: 'Cabras',
  equino: 'Caballos',
  asnal: 'Burros',
  mular: 'Mulas y machos',
};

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

/**
 * Las columnas del Excel de los lotes: código, nombre, finca, finalidad y metas. La finca se escribe por su nombre o
 * su código y solo se encuentran las que el operador ve.
 */
export const columnasDeLotes = (
  { fincas }: OpcionesDeReferencias,
  especies: readonly Especie[] = ESPECIES_MANEJADAS,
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
  { clave: 'finalidad', titulo: 'Finalidad', requerido: true, tipo: 'lista', opciones: FINALIDADES },
  { clave: 'fechaDeInicio', titulo: 'Fecha de inicio', requerido: true, tipo: 'fecha' },
  { clave: 'pesoMetaKg', titulo: 'Peso meta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'gdpMetaKg', titulo: 'Ganancia diaria meta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'fechaObjetivo', titulo: 'Fecha objetivo', requerido: false, tipo: 'fecha' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];
