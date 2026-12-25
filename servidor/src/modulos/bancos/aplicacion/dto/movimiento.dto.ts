import type { LigaDeMovimiento } from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { AvisoDeBancos, LineaDeConcepto } from '../../../core/contratos/bancos.contratos.js';
import type { OrigenDeMovimiento } from '../../dominio/origen-de-movimiento.js';
import type { ParteDeApertura } from '../../dominio/partes-de-apertura.js';

/** Una línea del reparto por concepto de un movimiento (CP4): el concepto y la parte del monto que clasifica. */
export interface LineaDeDesgloseDto {
  conceptoId: string;
  concepto: string;
  monto: string;
}

/** Una cuota de un cargo de tarjeta: cuánto es y si ya la marcó una conciliación (el emisor ya la facturó). */
export interface CuotaDeMovimientoDto {
  numero: number;
  monto: string;
  conciliada: boolean;
}

/** Movimiento tal como lo ve el usuario en pantalla. */
export interface MovimientoDto {
  id: string;
  cuentaBancariaId: string;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  /** En la moneda de su cuenta. */
  monto: string;
  /** La moneda de su cuenta (`GTQ` o la extranjera), el tipo usado y el equivalente en quetzales, guardados al registrarlo. */
  moneda: string;
  /** Quetzales por una unidad de `moneda`, texto decimal; `1` en quetzales. */
  tipoDeCambio: string;
  montoEnQuetzales: string;
  /** El día de la publicación del tipo usado; nulo en quetzales. */
  fechaDelTipoDeCambio: string | null;
  saldoInicial: boolean;
  /** La parte de la carga inicial que es (saldo del banco, depósito en tránsito…); `null` si es un movimiento normal. */
  parteDeApertura: ParteDeApertura | null;
  referencia: string | null;
  beneficiario: string | null;
  observaciones: string | null;
  /** Cómo se clasifica el dinero (H3b): el concepto y su nombre. */
  conceptoId: string;
  conceptoNombre: string;
  /** De quién es el dinero (CT-TER-B): cliente, proveedor u otro, y su nombre; nulos si no se dijo. */
  terceroId: string | null;
  terceroNombre: string | null;
  /** Intereses (H8): el bruto y el ISR retenido de una nota con un concepto que los pide; el `monto` es el neto. */
  interesBruto: string | null;
  isrRetenido: string | null;
  isrConstanciaEnQuetzales: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  cuentaBancariaNombre: string | null;
  /** La transferencia que lo creó, si es una de sus dos notas; si no, `null`. */
  transferenciaId: string | null;
  /** El cheque que lo creó, si es tipo `cheque`; si no, `null`. */
  chequeId: string | null;
  /** El número del cheque que lo creó; si no, `null`. */
  numeroDeCheque: number | null;
  /** La conciliación donde quedó marcado; si no, `null`. */
  conciliacionId: string | null;
  /** Cuándo se revirtió (se le creó un inverso); `null` si nunca se revirtió. */
  revertidoEn: string | null;
  motivoDeReversion: string | null;
  /** El movimiento original que revierte, si este es un inverso; si no, `null`. */
  revierteAId: string | null;
  /** Número correlativo de su tipo (nota de crédito o de débito, inversos incluidos); `null` en cheques, saldo inicial y notas de transferencia. */
  numero: number | null;
  /** Año del correlativo si la empresa lo reinicia cada año; 0 si no (lo normal). */
  anioDeNumero: number;
  /** El módulo que generó el movimiento (P6) y su documento; `null` si nació en Bancos. */
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  /** «PARA ABONO EN CUENTA» (art. 521): condición del cheque que eligió quien lo emitió; `false` fuera de los cheques. */
  paraAbonoEnCuenta: boolean;
  /** Lo que otros módulos tienen ligado a este movimiento (ver `LigaDeMovimiento`); vacío si nada. */
  ligas: readonly LigaDeMovimiento[];
  /** Lo calcula el servidor: si se puede corregir (una nota suelta, vigente, fuera de la carga inicial y sin ligas). */
  puedeCorregir: boolean;
  /** Lo calcula el servidor (ver `accionesDeMovimiento`): si se puede anular con un movimiento inverso. */
  puedeAnular: boolean;
  /** Lo calcula el servidor: si se puede eliminar de verdad (está limpio). */
  puedeEliminar: boolean;
  /** Lo calcula el servidor: si se le puede cambiar solo el concepto (no un inverso, ni una transferencia, ni el saldo inicial). */
  puedeReclasificar: boolean;
  /**
   * Nota suelta con un concepto que marca (VC-0b): la clave del módulo que puede ligarla a sus documentos
   * (`cuentas-por-pagar` con «Pago a proveedores», `cuentas-por-cobrar` con «Cobros a clientes»); nulo si no está marcada.
   */
  marcadaParaModulo: string | null;
  /** El reparto por concepto cuando no es «todo al concepto del movimiento»; vacío si no lo hay. */
  desglose: LineaDeDesgloseDto[];
  /** Las cuotas de una compra con tarjeta (cargo por el total repartido); vacío si no es una compra en cuotas. */
  cuotas: CuotaDeMovimientoDto[];
  /** Lo calcula el servidor (estructural: al marcar también se exige Cuentas por pagar activo). */
  puedeMarcar: boolean;
  puedeDesmarcar: boolean;
  /** Si se le puede indicar de quién es: una nota o un cheque sueltos, vigentes y sin marcar para Cuentas por pagar. */
  puedeAsignarTercero: boolean;
}

/** La nota registrada; `avisos` solo viene si hay alguno que no bloquea (el cargo de una tarjeta pasa su límite de crédito). */
export type MovimientoRegistradoDto = MovimientoDto & { avisos?: AvisoDeBancos[] };

/** Lo que se recibe para registrar o corregir un movimiento, ya validado en su forma. La API nunca acepta `tipo: 'cheque'`. */
export type SolicitudDeMovimiento = Omit<
  MovimientoDto,
  | 'id'
  | 'moneda'
  | 'tipoDeCambio'
  | 'montoEnQuetzales'
  | 'fechaDelTipoDeCambio'
  | 'parteDeApertura'
  | 'anuladoEn'
  | 'motivoDeAnulacion'
  | 'cuentaBancariaNombre'
  | 'transferenciaId'
  | 'chequeId'
  | 'numeroDeCheque'
  | 'conciliacionId'
  | 'revertidoEn'
  | 'motivoDeReversion'
  | 'revierteAId'
  | 'numero'
  | 'anioDeNumero'
  | 'moduloDeOrigen'
  | 'documentoDeOrigenId'
  | 'paraAbonoEnCuenta'
  | 'ligas'
  | 'puedeCorregir'
  | 'puedeAnular'
  | 'puedeEliminar'
  | 'puedeReclasificar'
  | 'marcadaParaModulo'
  | 'desglose'
  | 'cuotas'
  | 'puedeMarcar'
  | 'puedeDesmarcar'
  | 'conceptoId'
  | 'conceptoNombre'
  | 'terceroId'
  | 'terceroNombre'
  | 'puedeAsignarTercero'
  | 'interesBruto'
  | 'isrRetenido'
  | 'isrConstanciaEnQuetzales'
> & {
  tipo: 'credito' | 'debito';
  /** De quién es. Al corregir, ausente conserva el que había (quien no ve el campo no lo borra) y `null` lo quita. */
  terceroId?: string | null;
  /** Solo un cargo de tarjeta de crédito: en cuántas cuotas se reparte (2 a 60); sin valor, no es una compra en cuotas. */
  cuotas?: number | null;
  /** Solo con un concepto que pide datos de intereses (H8); si no, van vacíos. */
  interesBruto?: string | null;
  isrRetenido?: string | null;
  /** En una cuenta en moneda extranjera (U-8): el ISR en quetzales de la constancia del banco. */
  isrConstanciaEnQuetzales?: string | null;
  /** Lo elige el usuario en una nota; el saldo inicial no lo trae: lo asigna el sistema. */
  conceptoId?: string;
  /** Registrar la nota de débito ya marcada para Cuentas por pagar (exige el módulo activo). */
  marcarParaCuentasPorPagar?: boolean;
  /** Solo lo pasan las órdenes de otro módulo (nunca la API): el origen y el reparto por concepto fijos. */
  origen?: OrigenDeMovimiento;
  conceptos?: LineaDeConcepto[];
  /** Solo lo pasa la aprobación de una solicitud (nunca la API): ya pasó por el evaluador, no vuelve a evaluarse. */
  desdeSolicitud?: boolean;
  /** En una cuenta en moneda extranjera: acepta el tipo de cambio anterior a la fecha si falta su publicación (§4.1). */
  confirmarTipoAnterior?: boolean;
  /** Solo lo pasan las órdenes de otro módulo (nunca la API): la moneda que esperan de la cuenta y lo que acordaron. */
  monedaEsperada?: string;
  acordado?: ConversionAcordada;
};

/** Lo que un módulo de origen acordó con el banco: el tipo de cambio y/o el equivalente en quetzales. */
export interface ConversionAcordada {
  tipoDeCambio?: string;
  montoEnQuetzalesCentavos?: number;
}

/** Qué movimientos listar: de una cuenta y entre dos fechas (incluidas); lo que falte no filtra.
 * `clase` acota a solo notas (crédito o débito sueltas) o solo saldos iniciales; sin ella, todo (para el reporte). */
export interface FiltroDeMovimientos {
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
  /** Solo los movimientos con este concepto (para «Sin clasificar», el de sistema `sin_clasificar`). */
  conceptoId?: string;
  clase?: 'notas' | 'saldosIniciales';
}

/**
 * Lo que falta clasificar (concepto «Sin clasificar») en un periodo y cuenta: solo los originales vigentes
 * (un inverso sigue a su original y no se cuenta dos veces). Los montos son la suma de los créditos y la de los
 * débitos y cheques, por separado, para no mezclar entradas con salidas. Siempre en quetzales: las cuentas en otra
 * moneda suman por el equivalente de cada movimiento, nunca monedas distintas.
 */
export interface ResumenDeSinClasificar {
  cantidad: number;
  montoDeEntradas: string;
  montoDeSalidas: string;
}

/** Cambiar solo el concepto de varios movimientos a la vez (todo o nada). */
export interface SolicitudDeReclasificacion {
  movimientoIds: string[];
  conceptoId: string;
}

/** Aceptar sugerencias: cada movimiento con su concepto (todo o nada). */
export interface SolicitudDeReclasificacionVarios {
  asignaciones: Array<{ movimientoId: string; conceptoId: string }>;
  /** Los conceptos vienen de sugerencias aceptadas: queda dicho en el motivo de la auditoría. */
  porSugerencia: boolean;
}

/** De quién es el dinero de una nota o un cheque ya registrado; `null` lo quita. */
export interface AsignacionDeTercero {
  movimientoId: string;
  terceroId: string | null;
}

export interface ResultadoDeAsignacion {
  asignados: number;
  sinCambio: number;
}

/** Cuántos cambiaron de concepto y cuántos ya lo tenían (no se tocan ni se auditan). */
export interface ResultadoDeReclasificacion {
  reclasificados: number;
  sinCambio: number;
}
