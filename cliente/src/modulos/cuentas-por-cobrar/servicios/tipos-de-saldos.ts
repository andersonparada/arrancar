/** Saldo a favor, devoluciones y diferencias menores; el dinero viaja como texto con dos decimales. */
import type { FormaDeCobroGuardado, MedioDeCobro } from './tipos-de-cobros';

/** Un recibo con dinero a favor del cliente. */
export interface ReciboConSaldo {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  forma: FormaDeCobroGuardado;
  medio: MedioDeCobro | null;
  /** Recibo de una venta de control: paga documentos fiscales solo con un cruce. */
  deControl: boolean;
  /** Devolverlo pide la autorización de otra persona (cobro directo). */
  pideSegundaPersona: boolean;
  /** Recibo directo en efectivo sin depositar. */
  efectivoPorDepositar: boolean;
  libre: string;
  /** Anticipo guardado para un pedido (su número): no se aplica ni se devuelve aparte. */
  reservadoPara?: string | null;
}

export interface NotaConSaldo {
  abonoId: string;
  documento: string;
  fecha: string;
  libre: string;
}

export interface SaldoAFavor {
  clienteId: string;
  total: string;
  recibos: ReciboConSaldo[];
  notas: NotaConSaldo[];
}

export interface SolicitudDeCruce {
  cargoId: string;
  monto: string;
  motivo: string;
}

export interface AjusteDeSaldo {
  id: string;
  clienteId: string;
  documentoId: string;
  monto: string;
  fecha: string;
  causa: string;
  motivo: string;
  cobroId: string | null;
  estado: 'vigente' | 'anulado';
}

export interface OrigenDeDevolucion {
  cobroId: string | null;
  abonoId: string | null;
  referencia: string;
  monto: string;
}

export interface Devolucion {
  id: string;
  clienteId: string;
  clienteNombre: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  monto: string;
  medio: MedioDeDevolucion;
  referencia: string | null;
  recibidoPor: string | null;
  movimientoId: string | null;
  motivo: string;
  estado: 'vigente' | 'anulado';
  motivoDeAnulacion: string | null;
  registradaPorNombre: string | null;
  entregadoPor: string | null;
  laHizoElDueno: boolean;
  /** Cuándo se marcó la hoja firmada como archivada. */
  hojaArchivadaEn: string | null;
  hojaArchivadaPorNombre: string | null;
  origenes: OrigenDeDevolucion[];
}

/** La hoja que firma quien recibe el dinero devuelto. */
export interface ConstanciaDeDevolucion extends Devolucion {
  montoEnLetras: string;
  nombreDelClienteEsElActual: boolean;
  autorizadoPor: string | null;
  anulada: boolean;
  reimpresion: boolean;
}

export interface PaginaDeDevoluciones {
  filas: Devolucion[];
  total: number;
}

export interface ConsultaDeDevoluciones {
  clienteId?: string;
  estado?: 'vigente' | 'anulado';
  pagina: number;
  limite: number;
}

export interface MedioDeBancos {
  id: string;
  nombre: string;
}

export interface MediosParaDevolver {
  bancosActivo: boolean;
  cajaEncendida: boolean;
  cuentas: MedioDeBancos[];
  chequeras: MedioDeBancos[];
}

export type MedioDeDevolucion = 'efectivo' | 'cheque' | 'nota_de_debito' | 'transferencia' | 'tarjeta';

export interface SolicitudDeDevolucion {
  clienteId: string;
  fecha: string;
  motivo: string;
  origenes: { cobroId?: string; abonoId?: string; monto: string }[];
  medio: MedioDeDevolucion;
  recibidoPor: string;
  /** Si el dinero lo entregó otra persona. */
  entregadoPor?: string;
  cuentaBancariaId?: string;
  chequeraId?: string;
  beneficiario?: string;
  referencia?: string;
  noNegociable?: boolean;
  autorizacionId?: string;
}
