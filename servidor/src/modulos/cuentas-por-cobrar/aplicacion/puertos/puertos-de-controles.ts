import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ControlesDeVentas } from '../../dominio/controles-de-ventas.js';

/** Dónde se leen y se guardan los controles de la empresa (su configuración de nivel empresa). */
export interface ConfiguracionDeControles {
  /** Los de la empresa; donde no cambió nada, el predeterminado. */
  de(operador: Pick<Operador, 'cuentaId' | 'empresaId'>): Promise<ControlesDeVentas>;
  guardar(operador: Operador, controles: ControlesDeVentas): Promise<void>;
}
