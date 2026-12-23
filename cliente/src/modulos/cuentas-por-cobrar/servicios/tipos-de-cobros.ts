import type { ClaseDeRecibo } from './tipos-de-pagos-en-caja';
/** Las formas de cobro que se registran desde la pantalla «Cobrar». */
export type FormaDeCobro = 'deposito' | 'nota_ligada' | 'solo_retenciones' | 'directo';
/** Todas las formas con que puede aparecer un cobro ya registrado. */
export type FormaDeCobroGuardado = FormaDeCobro | 'caja' | 'saldo_inicial' | 'cuenta_de_apertura';
export type MedioDeCobro = 'efectivo' | 'cheque' | 'transferencia' | 'tarjeta';
export type EstadoDeCobro = 'vigente' | 'anulado' | 'rechazado';
export type NaturalezaDeAnticipo = 'bien' | 'servicio';

export interface AnticipoDeCobro {
  naturaleza: NaturalezaDeAnticipo;
  referenciaDeContrato: string | null;
  fechaPactadaDePrestacion: string | null;
  autorizacionFel: string | null;
  serie: string | null;
  numero: string | null;
}

/** Un cobro en la lista; el dinero viaja como texto con dos decimales. */
export interface CobroResumen {
  id: string;
  clienteId: string;
  clienteNombre: string;
  numero: number;
  numeroImpreso: string | null;
  forma: FormaDeCobroGuardado;
  medio: MedioDeCobro | null;
  fecha: string;
  monto: string;
  movimientoId: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  estado: EstadoDeCobro;
  anticipo: AnticipoDeCobro | null;
  /** El depósito de efectivo que lo ligó; nulo si está pendiente de depositar (solo el efectivo directo). */
  depositoDeEfectivoId: string | null;
  registradoPor: string | null;
  aplicado: string;
  retenido: string;
  saldoAFavor: string;
  /** Une los dos recibos de un mismo pago en caja; nulo si fue uno solo. */
  grupoDePagoId: string | null;
  /** Solo un cobro rechazado: cuándo, por qué y el débito de Bancos, si lo hubo. */
  rechazo: RechazoDeCobro | null;
}

export interface RechazoDeCobro {
  fecha: string;
  motivo: string;
  movimientoId: string | null;
}

/** Lo que se envía para registrar el rechazo de un cheque. */
export interface SolicitudDeRechazo {
  motivo: string;
  fecha: string;
  cuentaBancariaId?: string;
  sinDebitoEnElBanco?: boolean;
}

/** Lo que un cobro rebajó de un cargo (dinero o retención). */
export interface LineaDeCobro {
  id: string;
  cargoId: string;
  documento: string;
  tipo: string;
  autorizacionFel: string | null;
  monto: string;
  vigente: boolean;
}

export interface RetencionDeCobro extends LineaDeCobro {
  retencionRecibidaId: string;
}

/** El cobro con sus líneas y los avisos que no bloquearon el registro. */
export interface CobroConDetalle extends CobroResumen {
  aplicaciones: LineaDeCobro[];
  retenciones: RetencionDeCobro[];
  avisos: string[];
}

export interface ReciboDeCobro {
  cobroId: string;
  claseDeRecibo: 'cobro' | 'pago_de_control';
  titulo: string;
  /** Une los dos recibos de un mismo pago; nulo si fue uno solo. */
  grupoDePagoId: string | null;
  montoEnLetras: string;
  /** La deuda de esa clase antes y después; nulos en recibos anteriores a que se guardaran. */
  saldoAnterior: string | null;
  saldoNuevo: string | null;
  esAnticipo: boolean;
  recibidoPor: string | null;
  numeroImpreso: string | null;
  fecha: string;
  clienteId: string;
  clienteNombre: string;
  forma: FormaDeCobroGuardado;
  medio: MedioDeCobro | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  monto: string;
  aplicaciones: LineaDeCobro[];
  retenciones: RetencionDeCobro[];
  saldoAFavor: string;
  anticipo: AnticipoDeCobro | null;
  estado: EstadoDeCobro;
  rechazo: { fecha: string; motivo: string } | null;
  leyenda: string;
}

export interface PaginaDeCobros {
  filas: CobroResumen[];
  total: number;
}

/** Los filtros de la lista; lo que falte no filtra. */
export interface ConsultaDeCobros {
  clienteId?: string;
  forma?: FormaDeCobro | 'caja';
  medio?: MedioDeCobro;
  estado?: EstadoDeCobro;
  desde?: string;
  hasta?: string;
  pagina: number;
  limite: number;
}

export type ReglaDeRetencionInformada =
  | 'iva_exportador_agropecuario'
  | 'iva_exportador'
  | 'iva_contribuyente_especial'
  | 'iva_otro_agente'
  | 'iva_sector_publico'
  | 'iva_pequeno_contribuyente'
  | 'isr_opcional_simplificado';

export interface RetencionNuevaSolicitada {
  cargoId: string;
  regla: ReglaDeRetencionInformada;
  base: string;
  monto: string;
  motivo?: string;
}

export interface AnticipoSolicitado {
  naturaleza: NaturalezaDeAnticipo;
  referenciaDeContrato?: string;
  fechaPactadaDePrestacion?: string;
  autorizacionFel?: string;
  serie?: string;
  numero?: string;
}

/** Lo que se envía para registrar un cobro. */
export interface SolicitudDeCobro {
  clienteId: string;
  forma: FormaDeCobro;
  medio?: MedioDeCobro;
  fecha?: string;
  monto?: string;
  cuentaBancariaId?: string;
  referencia?: string;
  bancoDelCheque?: string;
  aplicaciones: { cargoId: string; monto: string }[];
  retenciones: { retencionId: string }[];
  retencionesNuevas: RetencionNuevaSolicitada[];
  anticipo?: AnticipoSolicitado;
  claseDelSaldoAFavor?: ClaseDeRecibo;
}

/** Un cliente para elegir a quién se le cobra. */
export interface ClienteParaCobrar {
  id: string;
  nombre: string;
  nit: string | null;
}

/** Un cargo del cliente (factura, nota de débito, saldo inicial) con lo que todavía debe. */
export interface CargoParaCobrar {
  id: string;
  documentoId: string | null;
  tipo: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  vencimiento: string | null;
  total: string;
  saldo: string;
  vencido: boolean;
}

/** Una retención ya informada en Libro de ventas que el cliente practicó y falta descontar. */
export interface RetencionPorDescontar {
  id: string;
  documentoId: string | null;
  nombreDeLaRegla: string;
  monto: string;
}

export interface CuentaParaDepositar {
  tipo: string;
  id: string;
  nombre: string;
  bancoNombre: string | null;
  activo: boolean;
}
