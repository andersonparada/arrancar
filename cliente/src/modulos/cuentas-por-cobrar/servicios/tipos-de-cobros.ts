import type { ClaseDeRecibo } from './tipos-de-pagos-en-caja';
import type { AjusteDeSaldo } from './tipos-de-saldos';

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
  /** Lo que ya se le devolvió al cliente de lo que quedó a favor. */
  devuelto: string;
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
  /** Solo si el cheque era de un turno que sigue abierto: ya salió con un depósito o un traslado registrado. */
  yaSalioDeLaCaja?: boolean;
}

/** Lo que hay que preguntar antes de rechazar el cheque de un turno abierto: quién responde por él. */
export interface PreparacionDelRechazo {
  preguntaPorLaCaja: { responsable: string } | null;
  /** En cuántos recibos salió el cheque: se rechazan todos. */
  recibos: number;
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

/** En la ficha, además, el número de la constancia que ampara la retención, si ya llegó. */
export interface RetencionDeFicha extends RetencionDeCobro {
  constancia: string | null;
}

/** El cobro con sus líneas y los avisos que no bloquearon el registro. */
export interface CobroConDetalle extends CobroResumen {
  /** La venta de la que nació: se anula anulando la venta. */
  ventaId?: string | null;
  aplicaciones: LineaDeCobro[];
  retenciones: RetencionDeFicha[];
  /** Las diferencias menores que se perdonaron al cobrar (también las anuladas). */
  ajustes: AjusteDeSaldo[];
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
  /** Lo que el recibo abonó al entregarse; lo que hoy cubre el cobro está en su ficha. */
  aplicaciones: LineaDeCobro[];
  retenciones: RetencionDeCobro[];
  /** Lo que se perdonó al cobrar: baja el saldo sin ser dinero recibido. */
  diferencias: LineaDeCobro[];
  /** Lo que quedó a favor del cliente al entregarlo. */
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
  forma?: FormaDeCobroGuardado;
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
  /** `cargoId` dice de qué saldo inicial es la que no trae documento. */
  retenciones: { retencionId: string; cargoId?: string }[];
  retencionesNuevas: RetencionNuevaSolicitada[];
  anticipo?: AnticipoSolicitado;
  claseDelSaldoAFavor?: ClaseDeRecibo;
  diferenciasMenores?: { cargoId: string; monto: string }[];
  /** La genera la pantalla al abrir y no cambia al reintentar. */
  claveDeIdempotencia?: string;
  autorizacionId?: string;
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
  /** `saldo_inicial` en lo que vino de la carga inicial. */
  origen: string;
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
  /** Solo en las de un saldo inicial, que no traen documento. */
  referenciaDeSaldoInicial: string | null;
  regla: string;
  nombreDeLaRegla: string;
  monto: string;
  /** El saldo inicial al que estuvo aplicada la última vez. */
  antecedente?: AntecedenteDeRetencion;
}

export interface AntecedenteDeRetencion {
  retencionId: string;
  tipoDelDocumento: string;
  fechaDelDocumento: string;
  /** Ese saldo se anuló (se corrigió o se eliminó). */
  anulado: boolean;
}

export interface CuentaParaDepositar {
  tipo: string;
  id: string;
  nombre: string;
  bancoNombre: string | null;
  activo: boolean;
}
