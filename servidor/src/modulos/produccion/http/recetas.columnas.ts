import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

const texto = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'texto' });
const numero = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'decimal' });

/** El Excel de las recetas: una fila por ingrediente, sin sueldos, gas ni costos. */
export const columnasDeRecetas = (): Columna[] => [
  texto('receta', 'Receta'),
  texto('productoCodigo', 'Código del producto'),
  texto('producto', 'Producto'),
  {
    ...{ clave: 'seHace', titulo: 'Se hace', requerido: false, tipo: 'lista' },
    opciones: { por_lote: 'Por lote', al_vender: 'Al vender' },
  },
  numero('rinde', 'Rinde'),
  texto('unidadDelRendimiento', 'Unidad del rendimiento'),
  texto('ingrediente', 'Ingrediente'),
  { clave: 'veces', titulo: 'Veces', requerido: false, tipo: 'entero' },
  texto('articuloCodigo', 'Código del artículo'),
  texto('articulo', 'Artículo'),
  numero('cantidad', 'Cantidad'),
  texto('unidad', 'Unidad'),
  numero('mermaPorcentaje', 'Merma %'),
  { clave: 'principal', titulo: 'Principal', requerido: false, tipo: 'siNo' },
];
