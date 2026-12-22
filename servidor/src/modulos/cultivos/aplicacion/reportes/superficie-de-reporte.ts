import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import type { ColumnaDeReporte } from '../dto/reporte.dto.js';

/**
 * Pone la unidad de la empresa en los títulos de las columnas de superficie (`superficie`, `rendimiento`,
 * `costoPorSuperficie`) y deja la hectárea en una columna secundaria solo si la unidad elegida no es la hectárea.
 */
export function columnasConUnidad(columnas: readonly ColumnaDeReporte[], unidad: UnidadDeReporte): ColumnaDeReporte[] {
  const titulos: Record<string, string> = {
    superficie: `Superficie sembrada (${unidad.abreviatura})`,
    rendimiento: `Rendimiento por ${unidad.nombre}`,
    costoPorSuperficie: `Costo por ${unidad.nombre}`,
  };
  return columnas
    .filter(({ clave }) => !(clave === 'hectareas' && unidad.esHectarea))
    .map((columna) => ({ ...columna, titulo: titulos[columna.clave] ?? columna.titulo }));
}
