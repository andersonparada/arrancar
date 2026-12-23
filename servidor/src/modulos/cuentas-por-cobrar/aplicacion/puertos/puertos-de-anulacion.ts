export interface LineaPorAnular {
  id: string;
  cargoId: string;
  montoCentavos: number;
}

export interface RetencionPorDevolver extends LineaPorAnular {
  retencionRecibidaId: string;
}

export interface DatosDeLaBaja {
  fecha: string;
  anuladoPor: string;
  motivo: string;
  /** Solo en un cobro directo: la autorización de la segunda persona. */
  autorizacionId: string | null;
}

export interface RepositorioDeAnulacionDeCobros {
  aplicacionesVigentes(cobroId: string): Promise<Array<LineaPorAnular & { cruceId: string | null }>>;
  retencionesVigentes(cobroId: string): Promise<RetencionPorDevolver[]>;
  /** Deja sin vigencia sus aplicaciones y retenciones y marca el cobro como anulado. */
  anular(cobroId: string, anulacion: DatosDeLaBaja): Promise<void>;
}

/** Las retenciones aplicadas, una por una. */
export interface RetencionesAplicadas {
  /** El recibo que la aplicó; nulo si no existe en la empresa. */
  cobroDe(retencionAplicadaId: string): Promise<string | null>;
  /** La deja sin vigencia; no se borra. */
  desactivar(retencionAplicadaId: string): Promise<void>;
}
