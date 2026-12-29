import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los rubros: los mismos datos del formulario, en el mismo orden. */
export const columnasDeRubros = (): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'grupo', titulo: 'Grupo', requerido: false, tipo: 'texto' },
  { clave: 'orden', titulo: 'Orden', requerido: true, tipo: 'entero' },
  {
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
  },
  { clave: 'mueveDinero', titulo: 'Mueve dinero', requerido: true, tipo: 'siNo' },
  { clave: 'pagaIva', titulo: 'Paga IVA', requerido: true, tipo: 'siNo' },
  { clave: 'activo', titulo: 'Activo', requerido: true, tipo: 'siNo' },
];
