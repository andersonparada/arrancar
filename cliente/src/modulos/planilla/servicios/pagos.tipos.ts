export type FormaDePago = 'transferencia' | 'cheque' | 'efectivo' | 'efectivo_sin_banco';
export type EstadoDelPago = 'vigente' | 'anulado';
export type EstadoDelRetiro = 'abierto' | 'liquidado' | 'anulado';
export type FormaDeRetiro = 'cheque' | 'nota_de_debito';
export type ConstanciaDeEntrega = 'firma' | 'huella';
export type DestinoDelFaltante = 'cuenta_por_cobrar_al_custodio' | 'perdida';

/** Un aviso que no bloquea: su código y el nombre de la persona o el dato que lo explica. */
export interface AvisoDePago {
  codigo: string;
  detalle: string;
}

/** Un recibo dentro de un pago; el dinero va como texto, o `null` sin ver montos. */
export interface ReciboDelPago {
  reciboId: string;
  trabajadorId: string;
  nombreDelTrabajador: string;
  monto: string | null;
  vigente: boolean;
  entregadoEn: string | null;
  entregadoPor: string | null;
  constancia: ConstanciaDeEntrega | null;
}

export interface Pago {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDePago;
  fecha: string;
  monto: string | null;
  movimientoId: string | null;
  retiroId: string | null;
  pagador: string | null;
  estado: EstadoDelPago;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  recibos: ReciboDelPago[];
  /** Solo vienen al pagar. */
  avisos: AvisoDePago[];
  /** Solo en la ficha de un pago en efectivo. */
  salioDelDineroGuardado?: boolean;
  /** El día en que se entregó el efectivo, si no es `fecha` (la de los libros). */
  fechaDeEntrega?: string | null;
  /** Solo en la ficha: el primer día de la planilla más reciente del pago. */
  inicioDeLaPlanilla?: string | null;
  corregidoEn?: string | null;
  motivoDeCorreccion?: string | null;
  /** Solo en la ficha. */
  corregidoPorNombre?: string | null;
  reemplazaA?: LigaDePago | null;
  reemplazadoPor?: LigaDePago | null;
}

export interface LigaDePago {
  id: string;
  numero: number;
  anio: number;
}

export interface DatosDeCorreccionDePago extends ConClave {
  motivo: string;
  fechaDeEntrega: string;
  pagador: string;
  constancias: { reciboId: string; constancia: ConstanciaDeEntrega }[];
}

export interface Retiro {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDeRetiro;
  movimientoId: string;
  custodio: string;
  custodioUsuarioId: string | null;
  fecha: string;
  monto: string | null;
  estado: EstadoDelRetiro;
  repartido: string | null;
  disponible: string | null;
  sobrante: string | null;
  faltante: string | null;
  motivoDeFaltante: string | null;
  destinoDelFaltante: DestinoDelFaltante | null;
  custodioTerceroId: string | null;
  movimientoDeDepositoId: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDePago[];
}

export interface RenglonDeBanca {
  nombre: string;
  banco: string;
  tipoDeCuenta: string | null;
  numeroDeCuenta: string;
  monto: string;
}

export interface ArchivoDeBanca {
  pagoId: string;
  numeroDelPago: string;
  registros: number;
  total: string;
  renglones: RenglonDeBanca[];
  avisos: AvisoDePago[];
}

export interface FiltroDePagos {
  planillaId?: string;
  retiroId?: string;
  estado?: EstadoDelPago;
}

/** Cada intento lleva su clave: un reintento de red o un doble clic no repite el pago. */
interface ConClave {
  claveDeIdempotencia: string;
}

export interface DatosDeTransferencia extends ConClave {
  /** `AAAA-MM-DD`; si falta, el servidor pone hoy. */
  fecha?: string;
  reciboIds: string[];
  cuentaBancariaId: string;
  referencia?: string;
}

export interface DatosDeCheques extends ConClave {
  /** `AAAA-MM-DD`; si falta, el servidor pone hoy. */
  fecha?: string;
  cheques: { reciboId: string; chequeraId: string }[];
}

export interface DatosDePagoSinBanco extends ConClave {
  recibos: { reciboId: string; constancia: ConstanciaDeEntrega }[];
  pagador: string;
  /** `AAAA-MM-DD`; si falta, el servidor pone hoy. */
  fecha?: string;
  delDineroGuardado?: boolean;
  /** El día en que de verdad se entregó, cuando se anota con fecha de hoy. */
  fechaDeEntrega?: string;
}

export interface DatosDeRetiro extends ConClave {
  forma: FormaDeRetiro;
  monto: string;
  fecha: string;
  /** Se omite: el servidor escribe el nombre del usuario custodio, que es también el del cheque. */
  custodio?: string;
  custodioUsuarioId: string;
  chequeraId?: string;
  cuentaBancariaId?: string;
  referencia?: string;
}

export interface DatosDeReparto extends ConClave {
  /** `AAAA-MM-DD`; si falta, el servidor pone hoy. */
  fecha?: string;
  reciboIds: string[];
}

export interface DatosDeLiquidacion {
  devuelto: string;
  faltante: string;
  cuentaBancariaId?: string;
  referencia?: string;
  motivoDeFaltante?: string;
  destinoDelFaltante?: DestinoDelFaltante;
  /** El tercero a quien se le cobra el faltante (obligatorio con `cuenta_por_cobrar_al_custodio`). */
  custodioTerceroId?: string;
}

export interface DatosDeAnulacionDePago {
  motivo: string;
  fecha?: string;
}

/** Un anticipo asignado al efectivo de un retiro; `entregadoEn` vacío mientras el custodio no lo entrega. */
export interface AnticipoDelRetiro {
  descuentoId: string;
  trabajadorId: string;
  trabajador: string;
  monto: string | null;
  entregadoEn: string | null;
  constancia: ConstanciaDeEntrega | null;
}
