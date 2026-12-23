import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ImpuestoRetenido = 'iva' | 'isr';
export type ReglaDeRetencion =
  | 'iva_exportador_agropecuario'
  | 'iva_exportador'
  | 'iva_contribuyente_especial'
  | 'iva_otro_agente'
  | 'iva_sector_publico'
  | 'iva_pequeno_contribuyente'
  | 'isr_opcional_simplificado'
  | 'iva_factura_especial'
  | 'isr_factura_especial'
  | 'iva_tarjeta';
/** Las que el usuario puede informar a mano. */
export type ReglaInformable = Exclude<
  ReglaDeRetencion,
  'iva_factura_especial' | 'isr_factura_especial' | 'iva_tarjeta'
>;
export type OrigenDeRetencion =
  'calculada' | 'informada' | 'factura_especial' | 'saldo_inicial' | 'liquidacion_de_tarjeta';
export type EstadoVisibleDeRetencion = 'esperada' | 'informada' | 'con_constancia' | 'descontada' | 'anulada';
export type EstadoDeRegistro = 'vigente' | 'anulada';
export type EstadoBuscadoDeRetencion = EstadoDeRegistro | 'todos';

/** Una retención recibida; el dinero viaja como texto con dos decimales. */
export interface RetencionRecibida {
  id: string;
  documentoId: string | null;
  clienteId: string;
  regla: ReglaDeRetencion;
  nombreDeLaRegla: string;
  impuesto: ImpuestoRetenido;
  origen: OrigenDeRetencion;
  referenciaDeSaldoInicial: string | null;
  /** La de la factura o la del saldo inicial (`AAAA-MM-DD`); nula en la de tarjeta. */
  fechaDelDocumento: string | null;
  base: string;
  /** En porcentaje (`15.00`); nulo en el ISR por escalones. */
  porcentaje: string | null;
  montoPropuesto: string;
  monto: string;
  motivoDelAjuste: string | null;
  esIndebida: boolean;
  constanciaId: string | null;
  /** Primer día del mes (`AAAA-MM-DD`). */
  periodoDeAplicacion: string;
  descontadaEn: string | null;
  cobroId: string | null;
  estado: EstadoDeRegistro;
  estadoVisible: EstadoVisibleDeRetencion;
}

/** Lo que responden las acciones: el resultado y lo que el usuario debe saber (no bloquea). */
export interface ResultadoConAvisos<T> {
  resultado: T;
  avisos: string[];
}

export interface FiltroDeRetenciones {
  clienteId?: string;
  /** Cualquier fecha del mes de aplicación. */
  periodo?: string;
  constancia?: 'con' | 'sin';
  estado?: EstadoBuscadoDeRetencion;
}

/** Una retención que el cliente practicó: sobre un documento o sobre un saldo inicial. */
export interface DatosDeRetencionInformada {
  documentoId: string | null;
  clienteId: string | null;
  referenciaDeSaldoInicial: string | null;
  fecha: string | null;
  regla: ReglaInformable;
  base: string;
  monto: string;
  porcentaje: string | null;
  motivo: string | null;
}

const RUTA = '/libro-de-ventas/retenciones';

/** Retenciones que los clientes le hacen a la empresa. */
export class ApiRetenciones {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDeRetenciones) {
    return this.http.obtener<RetencionRecibida[]>(RUTA, { ...filtro });
  }

  informar(datos: DatosDeRetencionInformada) {
    return this.http.crear<ResultadoConAvisos<RetencionRecibida>>(RUTA, datos);
  }

  ajustar(id: string, monto: string, motivo: string) {
    return this.http.crear<ResultadoConAvisos<RetencionRecibida>>(`${RUTA}/${id}/ajustar`, { monto, motivo });
  }

  cambiarPeriodo(id: string, periodo: string, motivo: string) {
    return this.http.crear<ResultadoConAvisos<RetencionRecibida>>(`${RUTA}/${id}/periodo`, { periodo, motivo });
  }

  anular(id: string, motivo: string) {
    return this.http.crear<ResultadoConAvisos<RetencionRecibida>>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiRetenciones = new ApiRetenciones(clienteHttp);
