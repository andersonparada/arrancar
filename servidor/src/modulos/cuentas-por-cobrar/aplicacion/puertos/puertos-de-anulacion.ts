export interface LineaPorAnular {
  id: string;
  cargoId: string;
  montoCentavos: number;
}

export interface RetencionPorDevolver extends LineaPorAnular {
  retencionRecibidaId: string;
}

export interface RepositorioDeAnulacionDeCobros {
  aplicacionesVigentes(cobroId: string): Promise<Array<LineaPorAnular & { cruceId: string | null }>>;
  retencionesVigentes(cobroId: string): Promise<RetencionPorDevolver[]>;
  /** Deja sin vigencia sus aplicaciones y retenciones y marca el cobro como anulado. */
  anular(cobroId: string, anulacion: { fecha: string; anuladoPor: string; motivo: string }): Promise<void>;
}
