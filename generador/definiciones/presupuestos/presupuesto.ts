import { definirRecurso, entero, fecha, texto } from '../../src/definicion/indice.js';

/**
 * Presupuesto por rubro y mes (`docs/modulos/planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md` §5.1). El estado, la
 * aprobación, los renglones, los cambios y su Excel se agregan a mano sobre lo generado. Genere su código con:
 *   npm run generar -- recurso presupuestos/presupuesto
 */
export const recurso = definirRecurso({
  modulo: 'presupuestos',
  entidad: 'Presupuesto',
  plural: 'Presupuestos',
  textos: { singular: 'presupuesto', plural: 'presupuestos' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'completa',
  seccion: 'operacion',
  icono: 'Calculator',
  baja: 'eliminar',
  campos: {
    nombre: texto({ requerido: true, largoMaximo: 100 }),
    mesInicial: fecha({ requerido: true, etiqueta: 'Mes inicial' }),
    meses: entero({ requerido: true, minimo: 1, maximo: 24 }),
  },
});
