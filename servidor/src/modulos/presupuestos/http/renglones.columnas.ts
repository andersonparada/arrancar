import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los renglones de un presupuesto (el presupuesto es el de la ruta). */
export const columnasDeRenglones = (rubros: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'rubroId',
    titulo: 'Rubro',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'rubroNombre',
    opciones: rubros,
  },
  { clave: 'mes', titulo: 'Mes (primer día)', requerido: true, tipo: 'fecha' },
  { clave: 'descripcion', titulo: 'Descripción', requerido: false, tipo: 'texto' },
  { clave: 'cantidad', titulo: 'Cantidad', requerido: false, tipo: 'decimal' },
  { clave: 'costoUnitario', titulo: 'Costo unitario', requerido: false, tipo: 'decimal' },
  { clave: 'monto', titulo: 'Monto', requerido: false, tipo: 'decimal' },
  { clave: 'mesesParaPagar', titulo: 'Meses para pagar', requerido: false, tipo: 'entero' },
];

/** Lo que además se exporta: el monto con sus ampliaciones, reducciones y traslados. */
export const COLUMNAS_SOLO_AL_EXPORTAR: Columna[] = [
  { clave: 'montoVigente', titulo: 'Monto vigente', requerido: false, tipo: 'decimal' },
];
