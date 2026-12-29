import type { SentidoDelDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { MedidaDeRubro } from '../rubro.js';
import type { ClaseDeImpuesto } from './impuestos.js';
import type { AccionDeSeguimiento } from './seguimiento.js';

/** Un total y, si el usuario puede verlo, de qué se compone. */
export interface GrupoDeDineroDto {
  titulo: string;
  total: string;
  detalle: Array<{ nombre: string; monto: string }> | null;
}

export interface LineaDeDineroDto {
  origen: string;
  /** Nulo: el usuario solo ve el total de ese origen. */
  concepto: string | null;
  sentido: SentidoDelDinero;
  monto: string;
}

export interface ImpuestoDelMesDto {
  clase: ClaseDeImpuesto;
  monto: string;
  /** Lo que sale del cálculo; nulo si no se calcula. */
  calculado: string | null;
  ajustado: boolean;
  motivo: string | null;
}

export interface MesDeDineroDto {
  mes: string;
  empieza: string;
  entra: string;
  sale: string;
  termina: string;
  lineas: LineaDeDineroDto[];
  impuestos: ImpuestoDelMesDto[];
}

/** Algo previsto de un mes que ya pasó y sobre lo que se pregunta. */
export interface PendienteDeRespuestaDto {
  renglonId: string;
  rubro: string;
  mes: string;
  /** El dinero, con IVA si lo lleva. */
  monto: string;
  /** Sin IVA: en esto se marca. */
  sinIva: string;
  /** El dinero se mueve estos meses después de `mes`; moverlo a otro mes los conserva. */
  mesesParaPagar: number;
  sentido: SentidoDelDinero;
  mide: MedidaDeRubro;
}

/** Lo previsto que se va a sumar, por renglón: sobre esto se marca «Ya se hizo», mover o quitar. */
export interface PrevistoPorPagarDto extends PendienteDeRespuestaDto {
  /** El mes en que entra o sale el dinero. */
  mesDePago: string;
}

export interface SeguimientoDto {
  id: string;
  renglonId: string;
  rubro: string;
  accion: AccionDeSeguimiento;
  monto: string;
  mesOrigen: string;
  mesNuevo: string | null;
}

export interface SiembraDto {
  nombre: string;
  presupuestado: string | null;
  gastado: string;
  porMes: Array<{ mes: string; monto: string }>;
  fechaDeCosecha: string | null;
  cantidadEsperada: string | null;
}

export interface DineroPorMesDto {
  hoy: string;
  empieza: string;
  saldos: GrupoDeDineroDto[];
  meses: MesDeDineroDto[];
  primerMesEnQueFalta: { mes: string; falta: string } | null;
  /** Lo previsto gastar y no gastado: «¿Todavía lo va a gastar?». Ya va sumado. */
  porResponder: PendienteDeRespuestaDto[];
  /** Todo lo previsto que está sumado en los meses, incluido lo de «porResponder». */
  previsto: PrevistoPorPagarDto[];
  /** Lo que se esperaba recibir y no llegó: «¿Todavía lo espera?». No va sumado. */
  sinConfirmar: PendienteDeRespuestaDto[];
  leDebenVencido: GrupoDeDineroDto[];
  seguimientos: SeguimientoDto[];
  /** Nulo si no hay siembras que mostrar. No van sumadas. */
  siembras: { soloLasQueVe: boolean; siembras: SiembraDto[] } | null;
  avisos: string[];
  /** Falta algo de algún fondo o cuenta que el usuario no ve. */
  incompleto: boolean;
  /** Si algún módulo registra las ventas: decide qué pasa con el impuesto al marcar un ingreso como hecho. */
  conVentas: boolean;
}
