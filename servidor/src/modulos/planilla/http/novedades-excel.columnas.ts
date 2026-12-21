import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Lo que la hoja de instrucciones explica de las columnas que no se entienden solas. */
export const NOTAS_DE_NOVEDADES_EXCEL = [
  'Cada fila es un pago de aguinaldo o de Bono 14: la persona y el concepto se escriben por su nombre o su código.',
  'Período de la prestación: el primer día del período que se paga (1 de diciembre para el aguinaldo, 1 de julio para el Bono 14). Si se deja vacío, el sistema propone el que corresponde a la fecha (diciembre: el que cerró el 30 de noviembre; enero: el segundo 50 % del período ya cerrado; de febrero a noviembre, un anticipo del que corre. Bono 14: julio, el que cerró el 30 de junio; de agosto a diciembre, el que corre; de enero a junio, un anticipo).',
  'Cada pago queda como novedad sin planilla; la planilla del período lo toma al calcularse.',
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
];
