/** Guarda las cuotas de un cargo de tarjeta (`bancos.cuotas_de_tarjeta`). */
export interface RepositorioDeCuotas {
  /** Reemplaza las cuotas del cargo por estas (de la 1 en adelante, dos decimales); sin montos, las quita. */
  reemplazar(empresaId: string, movimientoId: string, montos: string[]): Promise<void>;
  /** Si alguna cuota del cargo ya se marcó en una conciliación. */
  hayMarcadas(movimientoId: string): Promise<boolean>;
  /** Cuántas cuotas tiene el cargo; cero si no es una compra en cuotas. */
  cuantas(movimientoId: string): Promise<number>;
}
