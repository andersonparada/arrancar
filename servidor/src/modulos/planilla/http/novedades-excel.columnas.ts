import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Lo que la hoja de instrucciones explica de las columnas que no se entienden solas. */
export const NOTAS_DE_NOVEDADES_EXCEL = [
  'Cada fila es un pago de aguinaldo o de Bono 14: la persona y el concepto se escriben por su nombre o su código.',
  'Período de la prestación: el primer día del período que se paga (1 de diciembre para el aguinaldo, 1 de julio para el Bono 14). Si se deja vacío, el sistema propone el que corresponde a la fecha (diciembre: el que cerró el 30 de noviembre; enero: el segundo 50 % del período ya cerrado; de febrero a noviembre, un anticipo del que corre. Bono 14: julio, el que cerró el 30 de junio; de agosto a diciembre, el que corre; de enero a junio, un anticipo).',
  'Los pagos quedan en la planilla desde la que se importa y se pagan cuando ella se calcula: la persona debe ser de su grupo y la fecha caer en su período. Una fecha anterior es de una planilla ya cerrada: el pago olvidado va en una complementaria de ese período.',
  'No se repite un pago: una fila igual a una ya registrada (persona, concepto, período de la prestación, fecha y monto) da error. Los dos pagos de un mismo período (por ejemplo, el 50 % en diciembre y el 50 % en enero) llevan fechas distintas.',
  'Planilla y Estado salen al exportar y son solo informativas. Una fila con la columna Planilla llena ya está registrada y no se vuelve a cargar: déjela vacía en las filas nuevas.',
];

/** Una columna que se elige por su nombre o su código. */
const referencia = (
  datos: Pick<Columna, 'clave' | 'titulo'> & { campoDeNombre: string },
  opciones: Opciones,
): Columna => ({
  ...datos,
  requerido: true,
  tipo: 'referencia',
  tambienPorCodigo: true,
  opciones,
});

type Opciones = () => Promise<OpcionDeReferencia[]>;

/** Las columnas del Excel de novedades de aguinaldo y de Bono 14: persona y concepto por su nombre o código. */
export const columnasDeNovedadesDePrestacion = (personas: Opciones, conceptos: Opciones): Columna[] => [
  referencia({ clave: 'trabajadorId', titulo: 'Persona', campoDeNombre: 'trabajadorNombre' }, personas),
  referencia({ clave: 'conceptoId', titulo: 'Concepto', campoDeNombre: 'conceptoNombre' }, conceptos),
  { clave: 'fecha', titulo: 'Fecha del pago', requerido: true, tipo: 'fecha' },
  { clave: 'monto', titulo: 'Monto', requerido: true, tipo: 'decimal' },
  { clave: 'periodoDePrestacion', titulo: 'Período de la prestación', requerido: false, tipo: 'fecha' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
  { clave: 'planilla', titulo: 'Planilla', requerido: false, tipo: 'entero' },
];

/** Lo que solo se escribe al exportar: en qué punto está el pago. */
export const COLUMNAS_DE_NOVEDADES_SOLO_AL_EXPORTAR: Columna[] = [
  { clave: 'estadoDelPago', titulo: 'Estado', requerido: false, tipo: 'texto' },
];
