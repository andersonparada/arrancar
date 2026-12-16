/** Las fechas que se anotan del embarazo y la lactancia: nunca diagnóstico, archivos ni texto libre. */
export interface DatosDeProteccion {
  fechaDeAviso: string;
  fechaDeCertificacion: string | null;
  fechaProbableDeParto: string | null;
  fechaRealDeParto: string | null;
  fechaFinDeLactancia: string | null;
}

export interface AutorizacionJudicial {
  juzgado: string;
  expediente: string;
  fechaDeAutorizacion: string;
}

/** Una protección como la ve quien tiene `planilla.embarazo-y-lactancia.ver`. */
export interface ProteccionDeMaternidad extends DatosDeProteccion {
  id: string;
  trabajadorId: string;
  relacionId: string;
  fechaFinDeProteccion: string | null;
  /** El último día de la protección; `null` si sigue abierta. */
  protegidaHasta: string | null;
  autorizacion: AutorizacionJudicial | null;
  anuladaEn: string | null;
}

/** La sección de la ficha: los registros de la persona y los meses con que se propone el fin de la lactancia. */
export interface SeccionDeProteccion {
  protecciones: ProteccionDeMaternidad[];
  mesesDeLactanciaPropuestos: number | null;
}

/** Corregir exige el motivo, que queda en la auditoría. */
export type CorreccionDeProteccion = DatosDeProteccion & { motivo: string };
