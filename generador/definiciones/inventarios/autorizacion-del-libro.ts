import { definirRecurso, entero, fecha, texto } from '../../src/definicion/indice.js';

/**
 * Autorización del Libro de inventarios (INV-13, `docs/modulos/diseno-inventarios.md` §5.21): número de autorización
 * de la SAT, su fecha y el rango de folios. Sirve al reporte semestral y al detalle del Libro de inventarios. Los
 * folios no se traslapan y `desde <= hasta` (a mano, con una migración propia). No tiene Excel (pocos datos), así que
 * se define en `operacion`, que no importa ni exporta. Genere su código con:
 *   npm run generar -- recurso inventarios/autorizacion-del-libro
 */
export const recurso = definirRecurso({
  modulo: 'inventarios',
  entidad: 'AutorizacionDelLibro',
  plural: 'AutorizacionesDelLibro',
  textos: { singular: 'autorización del libro', plural: 'autorizaciones del libro' },
  genero: 'femenino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'operacion',
  icono: 'BookOpenCheck',
  baja: 'eliminar',
  mostrar: 'numeroDeAutorizacion',
  campos: {
    numeroDeAutorizacion: texto({ requerido: true, largoMaximo: 60, etiqueta: 'Número de autorización' }),
    fechaDeAutorizacion: fecha({ requerido: true, etiqueta: 'Fecha de autorización' }),
    folioDesde: entero({ requerido: true, minimo: 1, etiqueta: 'Folio inicial' }),
    folioHasta: entero({ requerido: true, minimo: 1, etiqueta: 'Folio final' }),
  },
});
