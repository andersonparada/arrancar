import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';
import { liquidacionesDelMes, type HechoDeLiquidacion, type RangoDelMes } from './liquidaciones-del-mes.js';

/** Un documento en moneda extranjera con lo que Multimoneda necesita de él, leído del saldo al corte (centavos). */
export interface DocumentoEnMoneda {
  id: string;
  proveedor: string;
  tipo: string;
  serie: string | null;
  numero: string;
  origen: string;
  esNota: boolean;
  moneda: string;
  /** Desde cuándo cuenta (emisión, o la fecha de inicio si el del libro es anterior). */
  fechaDeEfecto: string;
  tipoDeCambio: string;
  totalEnQuetzalesCentavos: number;
  retencionesEnQuetzalesCentavos: number;
  /** Lo que se debe (cargo, sin retenciones) o el saldo a favor original (nota), en la moneda del documento. */
  montoOriginalCentavos: number;
  /** El saldo al último día del mes, en la moneda del documento. */
  saldoAlFinalCentavos: number;
}

/** El día anterior a una fecha `AAAA-MM-DD`. */
export function diaAnteriorDe(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

/**
 * Desde cuándo existe la partida para el diferencial: un saldo inicial nace en la fecha de corte (el día anterior al
 * inicio, V-7), no el día que se emitió en el sistema anterior; lo demás, cuando empieza a contar.
 */
export function fechaDeOrigenDe(documento: DocumentoEnMoneda, fechaDeInicio: string | null): string {
  if (documento.origen === 'saldo_inicial' && fechaDeInicio) return diaAnteriorDe(fechaDeInicio);
  return documento.fechaDeEfecto;
}

/**
 * El valor original en quetzales: el del libro (total menos retenciones; la retención no se paga ni genera diferencial) o,
 * en un saldo inicial, el saldo al tipo de la fecha de corte.
 */
function valorOriginalDe(documento: DocumentoEnMoneda): number {
  if (documento.origen === 'saldo_inicial') {
    return TipoDeCambio.crear(documento.tipoDeCambio).aQuetzales(documento.montoOriginalCentavos);
  }
  return documento.esNota
    ? documento.totalEnQuetzalesCentavos
    : documento.totalEnQuetzalesCentavos - documento.retencionesEnQuetzalesCentavos;
}

const ETIQUETAS: Record<string, string> = { nota_de_credito: 'Nota de crédito', nota_de_debito: 'Nota de débito' };

function descripcionDe(documento: DocumentoEnMoneda): string {
  const etiqueta = documento.origen === 'saldo_inicial' ? 'Saldo inicial' : (ETIQUETAS[documento.tipo] ?? 'Documento');
  const numero = documento.serie ? `${documento.serie}-${documento.numero}` : documento.numero;
  return `${etiqueta} ${numero} · ${documento.proveedor}`;
}

export interface ContextoDeLaPartida {
  rango: RangoDelMes;
  fechaDeInicio: string | null;
  /** El saldo del documento el día anterior al mes, según el saldo al corte. */
  saldoAlInicioCentavos: number;
  hechos: readonly HechoDeLiquidacion[];
}

/** Qué es la partida y dónde se ve. */
function identidadDe(documento: DocumentoEnMoneda) {
  return {
    modulo: 'cuentas-por-pagar',
    recurso: 'cuentas-por-pagar.documentos',
    registroId: documento.id,
    descripcion: descripcionDe(documento),
    ruta: `/cuentas-por-pagar/documentos/${documento.id}`,
    moneda: documento.moneda,
    monetaria: true as const,
  };
}

/** Lo propio de cada documento: pasivo (cargo) o activo (nota con saldo a favor). */
function naturalezaDe(documento: DocumentoEnMoneda): Pick<PartidaEnMonedaExtranjera, 'naturaleza' | 'sentido'> {
  return documento.esNota
    ? { naturaleza: 'saldo_a_favor', sentido: 'activo' }
    : { naturaleza: 'cuenta_por_pagar', sentido: 'pasivo' };
}

/**
 * Arma la partida de un documento en moneda extranjera: un cargo es un pasivo (`cuenta_por_pagar`) y una nota de crédito con
 * saldo, un activo (`saldo_a_favor`). Devuelve `null` si no tuvo saldo ni movimiento en el mes o si no existía todavía.
 * No calcula nada del diferencial: solo informa lo que ya está guardado.
 */
export function partidaDeDocumento(
  documento: DocumentoEnMoneda,
  contexto: ContextoDeLaPartida,
): PartidaEnMonedaExtranjera | null {
  const fechaDeOrigen = fechaDeOrigenDe(documento, contexto.fechaDeInicio);
  if (fechaDeOrigen > contexto.rango.hasta) return null;
  const nacioEnElMes = fechaDeOrigen >= contexto.rango.desde;
  const saldoAlInicioCentavos = nacioEnElMes ? 0 : contexto.saldoAlInicioCentavos;
  const liquidaciones = liquidacionesDelMes(contexto.hechos, { rango: contexto.rango, nacioEnElMes });
  if (saldoAlInicioCentavos === 0 && documento.saldoAlFinalCentavos === 0 && liquidaciones.length === 0) return null;
  return {
    ...identidadDe(documento),
    ...naturalezaDe(documento),
    forma: 'partida',
    fechaDeOrigen,
    valorOriginalEnQuetzalesCentavos: valorOriginalDe(documento),
    montoOriginalCentavos: documento.montoOriginalCentavos,
    saldoAlInicioCentavos,
    saldoAlFinalCentavos: documento.saldoAlFinalCentavos,
    liquidaciones,
  };
}
