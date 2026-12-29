/** Lo que entrega y recibe la API de compensaciones. El dinero viaja como texto en quetzales. */

export type TipoDeRespaldo = 'liquidacion_firmada' | 'escritura_publica' | 'contrato_de_cuenta_corriente';

export type EstadoDeCompensacion = 'vigente' | 'anulado';

/** Lo que la persona le debe a la empresa. */
export interface CargoPorCobrarEnLaPropuesta {
  cargoId: string;
  etiqueta: string;
  clase: 'cobro' | 'pago_de_control';
  fechaEmision: string;
  vencimiento: string | null;
  saldo: string;
  retencionSinDescontar: string;
  /** El saldo menos lo retenido que falta descontar. */
  disponible: string;
  propuesto: string;
}

/** Lo que la empresa le debe a la persona. */
export interface CargoPorPagarEnLaPropuesta {
  cargoId: string;
  etiqueta: string;
  fechaEmision: string;
  vencimiento: string | null;
  autorizado: boolean;
  preguntarRetencion: boolean;
  saldo: string;
  propuesto: string;
}

export interface PropuestaDeCompensacion {
  clienteId: string;
  proveedorId: string;
  nombre: string;
  total: string;
  porCobrar: CargoPorCobrarEnLaPropuesta[];
  porPagar: CargoPorPagarEnLaPropuesta[];
}

export interface LineaDeCompensacion {
  cargoId: string;
  monto: string;
}

export interface SolicitudDeCompensacion {
  clienteId: string;
  proveedorId: string;
  fecha?: string;
  referenciaDelAcuerdo: string;
  tipoDeRespaldo: TipoDeRespaldo;
  numeroDeRespaldo?: string;
  fechaDeRespaldo?: string;
  motivoDeLaFecha?: string;
  observaciones?: string;
  porCobrar: LineaDeCompensacion[];
  porPagar: LineaDeCompensacion[];
  confirmoSinRetencionPorCobrar: boolean;
  confirmoSinRetencionPorPagar: boolean;
  confirmoElUmbral: boolean;
  claveDeIdempotencia: string;
}

export interface AnulacionDeCompensacion {
  fecha: string;
  motivo: string;
  referencia: string | null;
  porErrorDeRegistro: boolean;
  por: string | null;
}

export interface Compensacion {
  id: string;
  numero: string;
  fecha: string;
  registradaEl: string;
  registradaPor: string | null;
  monto: string;
  clienteId: string;
  proveedorId: string;
  nombre: string;
  nit: string | null;
  tieneArchivo: boolean;
  referenciaDelAcuerdo: string;
  tipoDeRespaldo: TipoDeRespaldo;
  numeroDeRespaldo: string | null;
  fechaDeRespaldo: string | null;
  motivoDeLaFecha: string | null;
  observaciones: string | null;
  estado: EstadoDeCompensacion;
  avisoDelUmbral: 'avisar' | 'bloquear' | null;
  sumaDelMes: string | null;
  anulacion: AnulacionDeCompensacion | null;
}

export interface RenglonDeCompensacion {
  documentoId: string;
  etiqueta: string;
  monto: string;
  saldoAnterior: string;
  saldoNuevo: string;
  retencion: string;
  autorizadoPor: string | null;
}

export interface CompensacionConDetalle extends Compensacion {
  porCobrar: RenglonDeCompensacion[];
  porPagar: RenglonDeCompensacion[];
  avisos: string[];
}

export interface ConsultaDeCompensaciones {
  clienteId?: string;
  estado?: EstadoDeCompensacion;
  desde?: string;
  hasta?: string;
  pagina: number;
  limite: number;
}

export interface PaginaDeCompensaciones {
  filas: Compensacion[];
  total: number;
}

export interface SolicitudDeAnulacion {
  motivo: string;
  referenciaDeAnulacion?: string;
  porErrorDeRegistro: boolean;
}

export interface ReporteDeCompensaciones {
  desde: string;
  hasta: string;
  filas: Compensacion[];
  /** Solo las vigentes. */
  total: string;
  notas: string[];
}
