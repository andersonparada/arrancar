import type { EstadoPorDescargar, LineaPorDescargar } from '../dto/por-descargar.dto.js';

/** Las líneas vendidas sin existencia, con la seguridad por caja de quien opera. */
export interface PendientesDeDescarga {
  listar(estado: EstadoPorDescargar, limite: number): Promise<LineaPorDescargar[]>;
  /** La línea pendiente de una venta vigente, bloqueadas la venta y la línea; nula si ya no está pendiente. */
  bloquear(lineaId: string): Promise<LineaPorDescargar | null>;
  marcarDescargada(lineaId: string, salida: { documentoId: string; costo: string | null }): Promise<void>;
  /** Cuántas líneas de ventas vigentes siguen pendientes hasta el fin del mes, de todas las cajas. */
  pendientesDelMes(periodo: string): Promise<number>;
}
