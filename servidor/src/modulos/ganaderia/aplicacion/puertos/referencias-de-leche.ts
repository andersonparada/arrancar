import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que Ganadería lee del Libro de compras por el mediador: el régimen de IVA de la empresa. */
export interface RegimenDeLaEmpresa {
  /**
   * Si el libro dice que la empresa estaba en el régimen general de IVA ese día. Con el libro apagado (o sin datos
   * fiscales) es `false`: no hay aviso.
   */
  esGeneral(operador: Operador, fecha: string): Promise<boolean>;
}

/** Lo que Ganadería lee de su configuración sobre la leche. */
export interface ConfiguracionDeLeche {
  /** Si se lleva el control lechero hembra por hembra (apagado por omisión). */
  controlPorHembra(operador: Operador): Promise<boolean>;
}
