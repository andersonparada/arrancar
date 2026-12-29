import { definirRecurso, entero, lista, siNo, texto } from '../../src/definicion/indice.js';

/**
 * Rubro de presupuesto (`docs/modulos/planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md` §5.1): catálogo de cada empresa
 * con lo que mide. Sus orígenes (cuentas contables y conceptos de gasto) se agregan a mano sobre lo generado. Se
 * inactiva con auditoría; no se elimina. Genere su código con:
 *   npm run generar -- recurso presupuestos/rubro
 */
export const recurso = definirRecurso({
  modulo: 'presupuestos',
  entidad: 'Rubro',
  plural: 'Rubros',
  textos: { singular: 'rubro', plural: 'rubros' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'ListTree',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 100 }),
    grupo: texto({ largoMaximo: 60 }),
    orden: entero({ requerido: true, minimo: 0, maximo: 999 }),
    mide: lista(
      { ingreso: 'Ingreso', gasto: 'Gasto', compra: 'Compra', inversion: 'Inversión', solo_dinero: 'Solo dinero' },
      { requerido: true },
    ),
    mueveDinero: siNo({ etiqueta: 'Mueve dinero', predeterminado: true }),
    pagaIva: siNo({ etiqueta: 'Paga IVA', predeterminado: true }),
  },
});
