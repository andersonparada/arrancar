const PEGADA = 'sticky right-0 border-l border-tierra-200 print:static dark:border-tierra-700';

/**
 * Las clases de la columna que no se esconde al deslizar una `TablaDesplazable` (la última: el total), según la parte
 * de la tabla. Cada una lleva su fondo, para que lo que pasa por debajo no se vea.
 */
export const COLUMNA_FIJA = {
  cabeza: `${PEGADA} bg-tierra-100 dark:bg-tierra-800`,
  cuerpo: `${PEGADA} bg-white dark:bg-tierra-800`,
  pie: `${PEGADA} bg-tierra-50 dark:bg-tierra-800`,
};
