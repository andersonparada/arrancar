import { definirRecurso, lista, texto } from '../../src/definicion/indice.js';

/**
 * Concepto de caja de Ventas y cobros (§9.2 de `docs/modulos/diseno-ventas-y-caja.md`): para qué se mueve efectivo
 * fuera de una venta («Compras menores», «Servicios», «Otros»; sin rubro). Se siembran de forma perezosa. Las tablas
 * ya existen desde VYC-E1: no se usan las que genera el generador. Genere su código con:
 *   npm run generar -- recurso cuentas-por-cobrar/concepto-de-caja
 */
export const recurso = definirRecurso({
  modulo: 'cuentas-por-cobrar',
  entidad: 'ConceptoDeCaja',
  plural: 'ConceptosDeCaja',
  textos: { singular: 'concepto de caja', plural: 'conceptos de caja' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'Receipt',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 80 }),
    tipo: lista({ ingreso: 'Ingreso', gasto: 'Gasto' }, { requerido: true }),
  },
});
