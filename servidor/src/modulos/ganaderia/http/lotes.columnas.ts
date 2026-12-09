import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const ESPECIES = { bovino: 'Bovinos', bubalino: 'Búfalos' };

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

/**
 * Las columnas del Excel de los lotes: código, nombre, finca, finalidad y metas. La finca se escribe por su nombre o
 * su código y solo se encuentran las que el operador ve.
 */
export const columnasDeLotes = ({ fincas }: OpcionesDeReferencias): Columna[] => [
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
  { clave: 'especie', titulo: 'Especie', requerido: true, tipo: 'lista', opciones: ESPECIES },
  { clave: 'finalidad', titulo: 'Finalidad', requerido: true, tipo: 'lista', opciones: FINALIDADES },
  { clave: 'fechaDeInicio', titulo: 'Fecha de inicio', requerido: true, tipo: 'fecha' },
  { clave: 'pesoMetaKg', titulo: 'Peso meta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'gdpMetaKg', titulo: 'Ganancia diaria meta (kg)', requerido: false, tipo: 'decimal' },
  { clave: 'fechaObjetivo', titulo: 'Fecha objetivo', requerido: false, tipo: 'fecha' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];
