/** El dinero cobrado sin caja que sigue guardado: salidas, conteos y ajustes (CXC-DG-C). El dinero viaja como texto. */
export type DestinoDeSalida = 'banco' | 'gasto' | 'dueno' | 'planilla' | 'proveedor' | 'compra' | 'otro';
export type TipoDeComprobante = 'recibo' | 'otro' | 'ninguno';
export type TipoDeAjuste = 'faltante' | 'sobrante' | 'saldo_inicial' | 'dinero_del_dueno';

export interface SalidaDeDinero {
  id: string;
  numero: string;
  fecha: string;
  /** El día real de entrega de un pago de planilla anotado con otra fecha. */
  entregadoEl?: string | null;
  destino: DestinoDeSalida;
  efectivo: string;
  entregadoA: string;
  motivo: string | null;
  banco: string | null;
  cuenta: string | null;
  boleta: string | null;
  conceptoNombre: string | null;
  tipoDeComprobante: TipoDeComprobante | null;
  numeroDeComprobante: string | null;
  registradaPor: string | null;
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

export interface SolicitudDeSalida {
  destino: Exclude<DestinoDeSalida, 'planilla' | 'proveedor' | 'compra'>;
  efectivo: string;
  entregadoA: string;
  fecha?: string;
  motivo?: string;
  banco?: string;
  cuenta?: string;
  boleta?: string;
  conceptoId?: string;
  tipoDeComprobante?: TipoDeComprobante;
  numeroDeComprobante?: string;
  claveDeIdempotencia?: string;
}

export interface AjusteDeConteo {
  id: string;
  tipo: TipoDeAjuste;
  monto: string;
  motivo: string;
  estado: 'vigente' | 'anulado';
  registradoPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  hechoPorUnaSolaPersona: boolean;
}

export interface ConteoDeDinero {
  id: string;
  fecha: string;
  contadoEn: string;
  /** Nulo para quien no ve las cifras y no registró ese conteo. */
  efectivoContado: string | null;
  contadoPor: string | null;
  registradoPor: string | null;
  /** Lo esperado, la diferencia y los ajustes solo llegan a quien puede verlos. */
  efectivoEsperado?: string;
  diferencia?: string;
  ajustes?: AjusteDeConteo[];
}

/** Lo que responde guardar un conteo: nunca dice si cuadró. */
export type ConteoGuardado = Pick<ConteoDeDinero, 'id' | 'fecha' | 'contadoEn'>;

export interface SolicitudDeConteo {
  efectivo: string;
  contadoPor?: string;
  claveDeIdempotencia?: string;
}

export interface SolicitudDeAjuste {
  tipo: TipoDeAjuste;
  motivo: string;
  destinoDelFaltante?: 'perdida';
  delDueno?: string;
}

export interface Pagina<Fila> {
  filas: Fila[];
  total: number;
}
