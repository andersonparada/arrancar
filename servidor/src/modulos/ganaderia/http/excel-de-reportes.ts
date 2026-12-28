import { CATALOGO_DE_ESPECIES, type Especie } from '../dominio/especies.js';
import { nombreDeCategoria } from '../dominio/nombres-de-categoria.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

/** Una fila de un Excel de reporte: cada columna lee su valor por su clave (texto, número, booleano o nada). */
export type FilaPlana = object;

/** Cómo se exporta un reporte: su hoja, su archivo, sus columnas y cómo aplanar sus datos en filas. */
export interface ExcelDeReporte<Datos> {
  nombre: string;
  archivo: string;
  columnas: Columna[];
  filas(datos: Datos): FilaPlana[];
}

/** Constructores de las columnas de los Excel de reporte: nada se importa, así que ninguna es obligatoria. */
export const texto = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'texto' });
export const fecha = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'fecha' });
export const entero = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'entero' });
export const decimal = (clave: string, titulo: string): Columna => ({
  clave,
  titulo,
  requerido: false,
  tipo: 'decimal',
});
export const siNo = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'siNo' });

/** Una clave de catálogo como texto para leer: `de_tercero` → `De tercero`. */
export const legible = (clave: string | null | undefined): string => {
  if (!clave) return '';
  return nombreDeCategoria(clave);
};

/** La especie como se lee en pantalla: `porcino` → `Cerdos`. */
export const nombreDeEspecie = (especie: Especie): string => CATALOGO_DE_ESPECIES[especie].nombre;

/** La nota que acompaña los reportes de un operador con fincas asignadas (§13). */
export const NOTA_DE_ALCANCE = 'Solo las fincas asignadas';

/** Agrega al final la nota de alcance si corresponde, en la primera columna de texto de `clave`. */
export const conNotaDeAlcance = (filas: FilaPlana[], soloAsignadas: boolean, clave: string): FilaPlana[] =>
  soloAsignadas ? [...filas, { [clave]: NOTA_DE_ALCANCE }] : filas;
