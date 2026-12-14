import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los grupos de pago: los mismos datos del formulario, en el mismo orden. */
export const columnasDeGruposDePago = (): Columna[] => [
  { clave: 'codigo', titulo: 'Codigo', requerido: true, tipo: 'texto' },
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  {
    clave: 'periodicidad',
    titulo: 'Cada cuánto se paga',
    requerido: true,
    tipo: 'lista',
    opciones: { mensual: 'Mensual', quincenal: 'Quincenal', catorcenal: 'Catorcenal', semanal: 'Semanal' },
  },
  { clave: 'fechaAncla', titulo: 'Fecha ancla (inicio de un período)', requerido: true, tipo: 'fecha' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
