/** Lo que los activos de saldo inicial de una clase traían al corte, para la apertura de Contabilidad. */
export interface SaldoInicialDeUnaClase {
  claseId: string;
  nombre: string;
  /** Los que al corte seguían en construcción van a «construcciones en curso», no a la cuenta de su clase. */
  enConstruccion: boolean;
  costoCentavos: number;
  acumuladaContableCentavos: number;
}

/** Las lecturas que Contabilidad pide a Activos fijos. Las tablas tienen seguridad por empresa (RLS). */
export interface ConsultasParaContabilidad {
  /** Los saldos iniciales de los activos cuyo corte es igual o anterior a la fecha, por clase. */
  saldosInicialesAl(fecha: string): Promise<SaldoInicialDeUnaClase[]>;
  /** Si hay costos o depreciación cerrada posteriores a la carga inicial hasta esa fecha: la apertura no los trae. */
  hayMovimientosDespuesDeLaCarga(fecha: string): Promise<boolean>;
  /** Si hay activos en uso con libros a esa fecha y el mes de la fecha no tiene su depreciación cerrada. */
  depreciacionPendienteDelMes(fecha: string): Promise<boolean>;
}
