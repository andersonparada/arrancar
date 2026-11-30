import type { Conciliacion, ConciliacionId, EstadoDeConciliacion } from '../../dominio/conciliacion.js';

/** Resumen de la última conciliación de una cuenta, para revisar el orden de los meses y si hay una sin autorizar. */
export interface ResumenDeLaUltimaConciliacion {
  id: string;
  anio: number;
  mes: number;
  estado: EstadoDeConciliacion;
  /** Fin de su período: el último día del mes o, en una tarjeta, la fecha de corte. */
  hasta: string;
}

export interface RepositorioConciliaciones {
  buscar(id: ConciliacionId): Promise<Conciliacion | null>;
  /**
   * La busca y la bloquea hasta el fin de la transacción (`select … for update`): quien sube o quita el estado de
   * cuenta, transcribe el saldo o termina no se pisa con otro que cambie la misma fila.
   */
  bloquear(id: ConciliacionId): Promise<Conciliacion | null>;
  agregar(conciliacion: Conciliacion): Promise<void>;
  guardar(conciliacion: Conciliacion): Promise<void>;
  eliminar(id: ConciliacionId): Promise<void>;
  /** La más reciente (por el fin de su período) de la cuenta; `null` si no tiene ninguna. */
  ultimaDeLaCuenta(cuentaBancariaId: string): Promise<ResumenDeLaUltimaConciliacion | null>;
  /**
   * Reemplaza las marcas de la conciliación por `movimientoIds`: marca los que
   * llegan y suelta (`conciliacion_id = null`) los que ya no vienen. Con `cuotaIds` (solo tarjetas) hace lo mismo con
   * las cuotas, y el cargo de una compra en cuotas queda conciliado cuando se marca su última cuota; sin ellas, las
   * cuotas no cambian.
   */
  guardarMarcas(conciliacionId: string, movimientoIds: string[], cuotaIds?: string[]): Promise<void>;
}
