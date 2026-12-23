/** Lo que se cargó como saldo inicial de una clase, sin descontar lo que pasó después. */
export interface CargaInicialDeUnaClase {
  claseId: string;
  /** Los que al corte de la carga seguían en construcción van a «construcciones en curso», no a la cuenta de su clase. */
  enConstruccion: boolean;
  costoCentavos: number;
  acumuladaContableCentavos: number;
}

/** Los activos dados de baja en unos días y la depreciación contable del mes que sus bajas congelaron. */
export interface BajasConDepreciacion {
  cantidad: number;
  cuotaCentavos: number;
}

/** Las lecturas que Contabilidad pide a Activos fijos. Las tablas tienen seguridad por empresa (RLS). */
export interface CostosPosteriores {
  yaEnLaPuente: number;
  fueraDeLaPuente: number;
}

export interface ConsultasParaContabilidad {
  /** Los saldos iniciales de los activos cuyo corte es igual o anterior a la fecha, por clase. */
  cargaInicialAl(fecha: string): Promise<CargaInicialDeUnaClase[]>;
  /**
   * Cuántos activos ya en uso o dados de baja a la fecha recibieron un costo después: por un lado los de una compra
   * marcada y anterior a la fecha (su costo está en la puente) y por otro los demás. Un activo puede salir en los dos.
   */
  activosConCostoPosterior(corte: { fecha: string; fechaDeInicio: string | null }): Promise<CostosPosteriores>;
  /** Si hay activos en uso con libros a esa fecha y el mes de la fecha no tiene su depreciación cerrada. */
  depreciacionPendienteDelMes(fecha: string): Promise<boolean>;
  /** Si algún activo tiene depreciación contable en el mes `aaaa-mm-01`, esté cerrado o no. */
  hayDepreciacionDelMes(periodo: string): Promise<boolean>;
  /** Las bajas vigentes (no de bienes de control) entre las dos fechas cuya cuota contable del mes es mayor que cero. */
  bajasConDepreciacion(rango: { desde: string; hasta: string }): Promise<BajasConDepreciacion>;
}
