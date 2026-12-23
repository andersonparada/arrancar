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

export interface AplicacionVigente extends LineaPorAnular {
  cruceId: string | null;
  fecha: string;
  /**
   * Se hizo después de registrar el cobro, con su saldo a favor (publicó `saldo_a_favor_aplicado`), aunque luego se
   * haya trasladado a una factura.
   */
  delSaldoAFavor: boolean;
}

export interface DatosDeLaBaja {
  fecha: string;
  anuladoPor: string;
  motivo: string;
  /** Solo en un cobro directo: la autorización de la segunda persona. */
  autorizacionId: string | null;
}

export interface RepositorioDeAnulacionDeCobros {
  aplicacionesVigentes(cobroId: string): Promise<AplicacionVigente[]>;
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
