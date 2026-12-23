export interface LineaPorAnular {
  id: string;
  cargoId: string;
  montoCentavos: number;
  /** Desde cuándo cuenta en su cargo: la del cobro o, si es posterior, el día en que entró el cargo. */
  fecha: string;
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
