import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ControlesDeVentas } from '../../dominio/controles-de-ventas.js';

/** Dónde se leen y se guardan los controles de la empresa (su configuración de nivel empresa). */
export interface ConfiguracionDeControles {
  /** Los de la empresa; donde no cambió nada, el predeterminado. */
  de(operador: Pick<Operador, 'cuentaId' | 'empresaId'>): Promise<ControlesDeVentas>;
  /** Escribe solo lo que cambia. @throws MotivoDeConfiguracionRequerido si cambia un control auditado sin motivo. */
  guardar(operador: Operador, controles: ControlesDeVentas, motivo?: string): Promise<void>;
}

/** El último cambio del tope del cobro sin caja ni banco de la empresa activa. */
export interface CambioDelTopeDirecto {
  /** Cuándo se cambió (ISO con hora). */
  fecha: string;
  cambiadoPor: string | null;
  /** Montos en centavos. */
  antesCentavos: number;
  despuesCentavos: number;
  motivo: string | null;
  /** La segunda persona que lo autorizó; `null` si no pasó por otra o se autoaprobó. */
  autorizadoPor: string | null;
  autoaprobado: boolean;
}

export interface RastroDelTopeDirecto {
  /** `null` si nunca se cambió. Lee con la transacción en curso. */
  ultimoCambio(): Promise<CambioDelTopeDirecto | null>;
}
