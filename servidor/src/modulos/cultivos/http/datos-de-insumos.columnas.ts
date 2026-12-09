import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

/** Las columnas del Excel de los datos de insumos: el artículo por su nombre o código y los datos agronómicos. */
export const columnasDeDatosDeInsumos = (articulos: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'articuloId',
    titulo: 'Artículo',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'articuloNombre',
    tambienPorCodigo: true,
    opciones: articulos,
  },
  { clave: 'ingredienteActivo', titulo: 'Ingrediente activo', requerido: false, tipo: 'texto' },
  { clave: 'registro', titulo: 'Registro', requerido: false, tipo: 'texto' },
  { clave: 'diasDeCarencia', titulo: 'Días de carencia', requerido: false, tipo: 'entero' },
  { clave: 'diasDeReingreso', titulo: 'Días de reingreso', requerido: false, tipo: 'entero' },
  {
    clave: 'categoriaToxicologica',
    titulo: 'Categoría toxicológica',
    requerido: false,
    tipo: 'lista',
    opciones: { ia: 'Ia', ib: 'Ib', ii: 'II', iii: 'III', iv: 'IV', u: 'U' },
  },
  { clave: 'dosisPorHectarea', titulo: 'Dosis por hectárea', requerido: false, tipo: 'decimal' },
];
