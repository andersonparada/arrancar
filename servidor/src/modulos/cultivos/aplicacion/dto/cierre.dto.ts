/** Una recomendación del cierre que no lo impide. */
export interface AvisoDeCierre {
  codigo: 'subproducto_pendiente' | 'deterioro_posible' | 'renta_por_debajo_de_la_cosecha' | 'fecha_de_cierre_movida';
  mensaje: string;
}

/** Lo que liquidó el cierre de un ciclo; los montos son nulos para quien no tiene `costos.ver`. */
export interface CierreDeCicloDto {
  id: string;
  cicloId: string;
  fecha: string;
  estado: 'vigente' | 'revertido';
  costoReal: string | null;
  costoProvisional: string | null;
  perdidas: string | null;
  diferencia: string | null;
  ajustado: string | null;
  deterioro: string | null;
  absorbido: string | null;
  aResultados: string | null;
  documentosDeInventarioIds: string[];
  fechaDeReversion: string | null;
  motivoDeReversion: string | null;
}

/** Lo que responde cerrar un ciclo: el cierre y los avisos. */
export interface ResultadoDeCierreDto {
  cierre: CierreDeCicloDto;
  avisos: AvisoDeCierre[];
}

/** Lo que se pide para cerrar: la fecha (hoy por omisión) o la de la última cosecha. */
export interface SolicitudDeCierre {
  fecha?: string | undefined;
  /** Usa la fecha de la última cosecha o pérdida en lugar de hoy. */
  enLaFechaDeLaUltimaCosecha?: boolean | undefined;
}

export interface VistaDeCierres {
  verCostos: boolean;
}
