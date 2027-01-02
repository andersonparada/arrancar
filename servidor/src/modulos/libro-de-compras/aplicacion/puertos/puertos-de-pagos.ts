import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPagable, SituacionDePago } from '../../dominio/calculo-de-pago.js';
import type { PagadoAlProveedorEnElMes } from '../../../core/contratos/libro-de-compras.contratos.js';
import type { PagoEnLaLista } from '../dto/documento-listado.dto.js';
import type { FormaGuardada, PagoDeDocumento } from '../../dominio/pago-de-documento.js';

/** Si la empresa anota en el libro cómo se pagó cada compra (`libro-de-compras.compras_pagadas.activas`). */
export interface ComprasPagadas {
  activas(contexto: ContextoEmpresa): Promise<boolean>;
}

export interface PagoGuardado extends PagoDeDocumento {
  vigente: boolean;
  creadoEn: Date;
}

export type PagoNuevo = Omit<PagoDeDocumento, 'id'>;

export interface RepositorioDePagos {
  /** El documento del destino propio con su saldo, bloqueado hasta el fin de la transacción; `null` si no genera deuda. */
  bloquearDocumento(documentoId: string): Promise<DocumentoPagable | null>;
  /** Los pagos y devoluciones vigentes del documento, del más antiguo al más nuevo. */
  vigentes(documentoId: string): Promise<PagoGuardado[]>;
  buscar(pagoId: string): Promise<PagoGuardado | null>;
  agregar(pago: PagoNuevo): Promise<string>;
  anular(pagoId: string, baja: { anuladoPor: string; motivo: string }): Promise<void>;
  /** Si el documento tuvo alguna vez un pago o devolución (aunque se anulara), o es la nota de una devolución. */
  tuvoPagos(documentoId: string): Promise<boolean>;
  /** Si el documento es una nota de crédito con una devolución vigente o que un pago posterior ya descontó. */
  dependeUnPagoDeLaNota(notaId: string): Promise<boolean>;
  /** Bloquea la factura de una nota de crédito; con otro documento no hace nada. */
  bloquearFacturaDeLaNota(notaId: string): Promise<void>;
}

/** Un movimiento de Bancos con lo que importa para pagar con él. */
export interface MovimientoParaPagar {
  movimientoId: string;
  fecha: string;
  tipo: 'cheque' | 'debito' | 'credito';
  monto: number;
  /** Lo que ya aplican los pagos o devoluciones vigentes del libro. */
  aplicado: number;
  conceptoId: string;
  terceroId: string | null;
  moneda: string;
  /** Anulado o revertido. */
  anulado: boolean;
  /** Lo generó otro módulo, es transferencia o saldo inicial. */
  deOtroOrigen: boolean;
  repartido: boolean;
  marcadoParaCuentasPorPagar: boolean;
}

export interface MovimientosParaPagar {
  /** Bloquea el movimiento; `null` si no existe en la empresa o el usuario no ve su cuenta. */
  bloquear(movimientoId: string): Promise<MovimientoParaPagar | null>;
  /** Si otro módulo lo tiene ligado (cobros, costos de Cultivos…). */
  ligadoFuera(operador: Operador, movimientoId: string): Promise<boolean>;
}

/**
 * Los módulos activos de la cuenta que cambian cómo se anota un pago. `cuentasPorPagar` solo es cierto si además la
 * empresa no anota sus compras como pagadas: entonces «Pago a proveedores» espera allí.
 */
export interface ModulosDelPago {
  activos(operador: Operador): Promise<{ bancos: boolean; ventas: boolean; cuentasPorPagar: boolean }>;
}

export interface ComprasPagadasDelMes {
  /** `mes` es el primer día (`AAAA-MM-01`); cuenta cada factura por su total menos notas, según la fecha de su pago. */
  delProveedor(proveedorId: string, mes: string): Promise<PagadoAlProveedorEnElMes>;
}

export interface FiltroDeCompras {
  mes?: string;
  forma?: FormaGuardada;
  usuarioId?: string;
  situacion?: SituacionDePago;
  sinBancarizar?: boolean;
}

export interface CompraPagadaDto {
  documentoId: string;
  proveedorId: string;
  proveedorNombre: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  fechaDePago: string | null;
  forma: FormaGuardada | null;
  usuarioId: string | null;
  /** Quién anotó el pago; `null` sin pago o si ese usuario ya no se puede leer. */
  usuarioNombre: string | null;
  total: string;
  saldo: string;
  situacion: SituacionDePago;
  sinBancarizar: boolean;
  /** Pago en efectivo cuya salida del dinero guardado se anotó a mano. */
  efectivoSinSalida: boolean;
}

export interface ListaDeComprasPagadas {
  /** Las compras vigentes del destino propio, de la más reciente a la más antigua. */
  listar(filtro: FiltroDeCompras): Promise<CompraPagadaDto[]>;
}

/** La situación de pago de unos documentos, para la lista de documentos. */
export interface ResumenDePagos {
  deDocumentos(documentoIds: readonly string[]): Promise<Map<string, PagoEnLaLista>>;
}

/** Un cheque o una salida (o un crédito, para las devoluciones) con que se puede pagar. */
export interface MovimientoDisponibleDto {
  id: string;
  fecha: string;
  tipo: 'cheque' | 'debito' | 'credito';
  numero: string | null;
  cuenta: string;
  beneficiario: string | null;
  concepto: string;
  monto: string;
  /** Lo que todavía no paga otra factura. */
  disponible: string;
  /** Al elegirlo para una compra: el cheque no está a nombre de su proveedor. */
  aviso?: string;
}

export interface ListaDeMovimientosDisponibles {
  movimientos: MovimientoDisponibleDto[];
  hayMas: boolean;
}

export interface BusquedaDeDisponibles {
  sentido: 'pago' | 'devolucion';
  buscar?: string | undefined;
  /** Con Cuentas por pagar y sin la opción de compras pagadas: «Pago a proveedores» no se ofrece. */
  conCuentasPorPagar: boolean;
  /** Para preguntar qué movimientos ya están pagando en otro módulo. */
  operador: Operador;
  /** El proveedor de la compra que se paga: sus cheques a otro nombre llevan aviso. */
  proveedorId?: string | undefined;
}

export interface MovimientosDisponibles {
  /**
   * Del más reciente al más antiguo: salidas para pagar, créditos para las devoluciones. `buscar` acota por número,
   * beneficiario o monto. No revisa permisos: quien llama decide si el usuario puede ver Bancos.
   */
  listar(busqueda: BusquedaDeDisponibles): Promise<ListaDeMovimientosDisponibles>;
  /** Los movimientos que unos pagos ya tienen, quede o no algo de ellos: `disponible` es el monto entero. */
  porIds(ids: readonly string[]): Promise<MovimientoDisponibleDto[]>;
}

export interface SaldoDeProveedorDelLibro {
  terceroId: string;
  categoriaId: string | null;
  nombre: string;
  /** Positivo se le debe. */
  netoCentavos: number;
}

/** El corte de los saldos y desde cuándo cuenta la empresa (`null` si no tiene fecha de inicio). */
export interface CorteDeComprasPagadas {
  fecha: string;
  fechaDeInicio: string | null;
}

export interface SaldosDeComprasPagadas {
  /** Lo que se debe a cada proveedor a la fecha; `hayCompras` dice si alguna vez se usó el destino propio. */
  alCorte(corte: CorteDeComprasPagadas): Promise<{ hayCompras: boolean; saldos: SaldoDeProveedorDelLibro[] }>;
}
