import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/**
 * Las columnas del Excel de la producción esperada por coproducto de un ciclo (el ciclo es el de la ruta): una fila por
 * coproducto, con el artículo por su nombre o su código y la cantidad en su unidad base.
 */
export const columnasDeProduccionesEsperadas = (opciones: {
  articulos: () => Promise<OpcionDeReferencia[]>;
}): Columna[] => [
  {
    clave: 'articuloId',
    titulo: 'Coproducto',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'articuloNombre',
    tambienPorCodigo: true,
    opciones: opciones.articulos,
  },
  { clave: 'cantidad', titulo: 'Producción esperada', requerido: true, tipo: 'decimal' },
];
