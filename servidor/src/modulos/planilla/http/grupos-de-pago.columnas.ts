import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** El valor es el día de la semana (0 es domingo), como lo pide el formulario. */
const DIAS_DE_DESCANSO = {
  '0': 'Domingo',
  '1': 'Lunes',
  '2': 'Martes',
  '3': 'Miércoles',
  '4': 'Jueves',
  '5': 'Viernes',
  '6': 'Sábado',
};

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
  {
    clave: 'diaDeDescanso',
    titulo: 'Día de descanso (quincenal y mensual)',
    requerido: false,
    tipo: 'lista',
    opciones: DIAS_DE_DESCANSO,
  },
  {
    clave: 'fechaAncla',
    titulo: 'Primer día de un período de pago (semanal y catorcenal)',
    requerido: false,
    tipo: 'fecha',
  },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
