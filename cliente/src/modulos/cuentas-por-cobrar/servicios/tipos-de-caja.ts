import type { DevolucionPedidaDeVenta } from './devoluciones-de-venta.api';
import type { SolicitudDeCorreccionDeDeposito } from './tipos-de-depositos';
/** Lo que la API de Caja (Ventas y cobros) envía y recibe; el dinero viaja como texto. */
import type { CobroDirectoPorAutorizar } from './tipos-de-cobro-directo';
import type { SolicitudDeDevolucion } from './tipos-de-saldos';

export interface Caja {
  id: string;
  nombre: string;
  clase: 'directa' | 'con_turno';
  localidadNombre: string | null;
  bodegaNombre: string | null;
  activa: boolean;
}

export interface Turno {
  id: string;
  cajaId: string;
  cajaNombre: string;
  numero: number;
  anioDeNumero: number;
  /** Nombre de usuario de quien responde por el arqueo. */
  responsable: string;
  /** Quién responde por el turno; solo él puede recibir un traslado en él. */
  responsableId: string;
  abiertoEn: string;
  cerradoEn: string | null;
  fechaDeOperacion: string;
  fondoInicial: string;
  estado: 'abierto' | 'cerrado';
}

export type TipoDeMovimiento =
  'ingreso' | 'gasto' | 'compra_de_inventario' | 'retiro' | 'deposito' | 'traslado' | 'abono_de_cartera' | 'devolucion';

/** Los tipos que una persona registra a mano en esta pantalla (la compra de inventario espera su selector de artículos). */
export type TipoManual = 'ingreso' | 'gasto' | 'retiro' | 'deposito' | 'traslado';

export type Confirmacion = 'no_aplica' | 'en_transito' | 'confirmado' | 'rechazado';

export interface Movimiento {
  id: string;
  turnoId: string;
  cajaId: string;
  numero: number;
  anioDeNumero: number;
  tipo: TipoDeMovimiento;
  confirmacion: Confirmacion;
  medio: string;
  monto: string;
  concepto: string | null;
  descripcion: string | null;
  referencia: string | null;
  fotoArchivoId: string | null;
  /** La nota de Bancos que confirmó el depósito. */
  movimientoDeBancoId: string | null;
  estado: 'vigente' | 'anulada';
  creadoPor: string | null;
  creadoPorNombre: string | null;
  creadoEn: string;
}

/** Una nota de crédito de Bancos que podría confirmar un depósito (mismo monto, sin otro uso). */
export interface NotaDeBancosCandidata {
  id: string;
  fecha: string;
  cuentaBancaria: string;
  referencia: string | null;
  beneficiario: string | null;
  monto: string;
}

/** Cómo se confirma un depósito con Bancos: la cuenta que lo recibió o la nota que ya existe (una sola de las dos). */
export interface ConfirmacionDeDeposito {
  cuentaBancariaId?: string;
  movimientoDeBancoId?: string;
  fecha?: string;
  referencia?: string;
}

export interface MovimientoSolicitado {
  turnoId: string;
  tipo: TipoManual;
  medioId: string;
  monto: string;
  conceptoId: string | null;
  descripcion: string | null;
  referencia: string | null;
  fotoArchivoId: string | null;
  autorizacionId: string | null;
  claveDeIdempotencia: string;
}

export interface Arqueo {
  id: string;
  turnoId: string;
  cajaId: string;
  clase: 'parcial' | 'de_cierre';
  realizadoEn: string;
  arqueadoPor: string;
  arqueadoPorNombre: string;
  efectivoContado: string;
  /** Nulo si el arqueo es ciego para quien lo ve. */
  efectivoEsperado: string | null;
  diferencia: string | null;
  chequesContados: string;
  chequesEsperados: string | null;
  diferenciaDeCheques: string | null;
  /** Lo declarado por tarjeta, transferencia y demás; lo esperado es nulo en un arqueo ciego. */
  otrosMedios: { medioId: string; declarado: string; esperado: string | null; sinDeclarar?: boolean }[];
  motivoDeDiferencia: string | null;
  eraCiego: boolean;
  estado: 'vigente' | 'anulada';
  motivoDeAnulacion: string | null;
}

export interface ArqueoSolicitado {
  clase: 'parcial' | 'de_cierre';
  conteo: { denominacion: string; cantidad: number }[];
  cheques: { numero: string; banco: string; monto: string }[];
  otrosMedios: { medioId: string; monto: string }[];
  motivoDeDiferencia: string | null;
}

export interface ResumenDelTurno {
  turnoId: string;
  estado: 'abierto' | 'cerrado';
  fondoInicial: string;
  /** Verdadero si el arqueo es ciego para quien pide: no hay totales. */
  oculto: boolean;
  efectivoEsperado: string | null;
  chequesEsperados: string | null;
  partidas: { origen: string; medioId: string; clase: string; monto: string }[] | null;
}

export interface MedioDePago {
  id: string;
  nombre: string;
  claveDeSistema: string | null;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

export interface ConceptoDeCaja {
  id: string;
  nombre: string;
  tipo: 'ingreso' | 'gasto';
  activo: boolean;
}

export type AccionAutorizable =
  | 'retiro'
  | 'gasto'
  | 'anular_arqueo'
  | 'anular_cobro_directo'
  | 'cobro_directo_sobre_tope'
  | 'devolver_saldo_directo'
  | 'devolver_con_aprobacion'
  | 'corregir_deposito'
  | 'devolver_venta'
  | 'anular_devolucion_de_venta'
  | 'rebajar_venta';

export interface AutorizacionSolicitada {
  cajaId: string;
  accion: AccionAutorizable;
  usuario: string;
  contrasena: string;
  monto: string | null;
  hashDeOperacion?: string | undefined;
  devolucion?: SolicitudDeDevolucion | undefined;
  cobroDirecto?: CobroDirectoPorAutorizar | undefined;
  /** La devolución de una venta tal como se va a registrar: la huella y el monto los calcula el servidor. */
  devolucionDeVenta?: (DevolucionPedidaDeVenta & { ventaId: string }) | undefined;
  /** La venta que se rebaja sin devolver; el monto va en `monto`. */
  rebajaDeVenta?: { ventaId: string } | undefined;
  /** La corrección de un depósito tal como se va a hacer. */
  correccionDeDeposito?: (SolicitudDeCorreccionDeDeposito & { depositoId: string }) | undefined;
}

export interface AutorizacionConcedida {
  autorizacionId: string;
  autorizadaPor: string;
  autoaprobada: boolean;
  expiraEn: string;
}

export interface CatalogosDeLaCaja {
  medios: MedioDePago[];
  conceptos: ConceptoDeCaja[];
}
