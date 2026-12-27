/** Un descuento para un tercero cuyo reintegro todavía no se puede devolver en la fecha de la planilla. */
export interface ReintegroSinFecha {
  trabajadorNombre: string;
  esEmbargo: boolean;
}

/** Lo que aprobar, anular y reintegrar preguntan sobre el dinero retenido para terceros (§43.16 F). */
export interface RetencionesDeLaPlanilla {
  /** Persona, descuentos y recibos de lo que la planilla retiene o reintegra, antes de medir. */
  bloquear(planillaId: string): Promise<void>;
  /**
   * La primera fecha con la que se puede anular (`null`: con ninguna todavía) y si lo entregado a terceros la limita:
   * una anterior al devengo vale cuando el mínimo es el devengo, porque la reversa cuenta ahí.
   */
  paraAnular(planillaId: string): Promise<{ fechaMinima: string | null; laLimita: boolean }>;
  reintegrosSinFecha(planillaId: string): Promise<ReintegroSinFecha[]>;
  /**
   * Las devoluciones de lo retenido de más que van con la planilla y cuya orden tuvo después de autorizarlas una
   * resolución: se vuelven a medir antes de aprobar.
   */
  devolucionesPorMedirOtraVez(planillaId: string): Promise<string[]>;
  /** El reintegro que va con la planilla, ¿cabe en alguna sin aprobar de su grupo? */
  noCabeEnSuPlanilla(descuentoId: string, montoCentavos: number): Promise<boolean>;
}
