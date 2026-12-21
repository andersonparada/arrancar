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

/** Las cifras con que se cuenta la lactancia (CT arts. 152 y 153): desde que la madre regresa a sus labores, tras el descanso posnatal. */
export interface ReglasDeLactancia {
  descansoPostnatalDias: number;
  /** Abajo de estos meses el fin de la lactancia no se acepta. */
  mesesDeLaLey: number;
  /** Los meses con que se propone: el mayor entre la ley y lo que la empresa alargó. */
  mesesPropuestos: number;
}

/** La sección de la ficha: los registros de la persona y las cifras con que se propone el fin de la lactancia (`null` sin cifras de la ley). */
export interface SeccionDeProteccion {
  protecciones: ProteccionDeMaternidad[];
  lactancia: ReglasDeLactancia | null;
}

/** Corregir exige el motivo, que queda en la auditoría. */
export type CorreccionDeProteccion = DatosDeProteccion & { motivo: string };
