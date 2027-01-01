import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

const columnaDeMide: Columna = {
  clave: 'mide',
  titulo: 'Mide',
  requerido: true,
  tipo: 'lista',
  opciones: {
    ingreso: 'Ingreso',
    gasto: 'Gasto',
    compra: 'Compra',
    inversion: 'Inversión',
    solo_dinero: 'Solo dinero',
  },
};

const columnaDeSentido: Columna = {
  clave: 'sentido',
  titulo: 'Solo dinero: entra o sale',
  requerido: false,
  tipo: 'lista',
  opciones: { entra: 'Entra', sale: 'Sale' },
};

/** Las columnas del Excel de los rubros: los mismos datos del formulario, en el mismo orden. */
export const columnasDeRubros = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'grupo', titulo: 'Grupo', requerido: false, tipo: 'texto' },
  { clave: 'orden', titulo: 'Orden', requerido: true, tipo: 'entero' },
  columnaDeMide,
  { clave: 'mueveDinero', titulo: 'Mueve dinero', requerido: true, tipo: 'siNo' },
  { clave: 'pagaIva', titulo: 'Paga IVA', requerido: true, tipo: 'siNo' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
  columnaDeSentido,
  { clave: 'esDePlanilla', titulo: 'Es el de la planilla', requerido: false, tipo: 'siNo' },
];
