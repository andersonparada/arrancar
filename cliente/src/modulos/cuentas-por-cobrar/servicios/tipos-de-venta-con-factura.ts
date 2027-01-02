import type { RespuestaSobreLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import type { PagoPedido, CondicionDeVenta, LineaPedida } from './ventas.api';

/** Las facturas que se pueden registrar desde una venta. */
export type TipoDeFactura = 'FACT' | 'FCAM' | 'FPEQ' | 'FCAP' | 'FARP' | 'FCRP' | 'FPEC' | 'FCPC';

/** `fel_anulada_en_la_sat` deja la factura ocupada; `error_de_captura` permite registrarla de nuevo. */
export type CausaDeAnulacionDeFactura = 'fel_anulada_en_la_sat' | 'error_de_captura';

/** La factura de una venta formal, como la devuelve el servidor. */
export interface FacturaDeVenta {
  tipoDte: string;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  verificacion: string;
  estadoSat: 'vigente' | 'anulado';
  /** En la ficha: se registró con su mes ya cerrado en Contabilidad y la partida quedó aquí. */
  partidaEn?: string | null;
}

/** La factura del Libro de ventas con la que se ligó una venta anotada sin factura. */
export interface FacturaLigada {
  documentoId: string;
  serie: string | null;
  numero: string;
  fecha: string;
  /** Es la factura de las ventas pequeñas del día. */
  delDia?: boolean;
  /** Se registró con su mes ya cerrado en Contabilidad: dónde quedó la partida. */
  partidaEn?: string | null;
}

/** Lo de una venta anotada sin factura: la que ya tiene o desde cuándo se le puede registrar. */
export interface LigaDeLaVenta {
  facturaLigada?: FacturaLigada | null;
  /** Solo en la ficha: si admite «Registrar su factura», desde qué día se entregó. */
  suFactura?: { entregadaEl: string } | null;
}

/** La venta de una factura hecha en otro sistema: aquí sí viaja el precio, porque la factura ya lo dice. */
export interface VentaConFacturaPedida extends RespuestaSobreLasVentas {
  cajaId: string;
  claveDeIdempotencia: string;
  clienteId: string;
  localidadId: string;
  tipoDte: TipoDeFactura;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  total: string;
  lineas: (LineaPedida & { precioUnitario: string })[];
  pagos: PagoPedido[];
  condicion: CondicionDeVenta;
  autorizacionDeLimiteId?: string | null;
  autorizacionDeCobroDirectoId?: string | null;
  /** La factura dice un tipo que no es el del régimen y así se registra. */
  tipoConfirmado?: boolean;
}

/** Lo que dice el servidor sobre las facturas que caben en el régimen en una fecha de emisión. */
export interface TiposDeFactura {
  regimenIva: string | null;
  propuesto: TipoDeFactura | null;
  ofrecidos: TipoDeFactura[];
  motivoSinTipos: string | null;
  /** Por cada tipo que no cabe pero se admite confirmándolo. */
  avisos: Partial<Record<TipoDeFactura, string>>;
  /** El mes de la fecha ya cerró en Contabilidad: se pide confirmar antes de registrar. */
  avisoDeMesCerrado?: string;
}

/** Lo que responde ligar una venta de una caja que quien factura no puede abrir. */
export interface VentaLigadaSinAcceso {
  id: string;
  numero: string;
  sinAcceso: true;
  avisos: string[];
}
