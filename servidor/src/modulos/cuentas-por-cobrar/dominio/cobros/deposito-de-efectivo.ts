import {
  DepositoSinRecibos,
  DiferenciaDeDepositoSinMotivo,
  FechaDeDepositoInvalida,
  MotivoDeDiferenciaSobrante,
  ReciboNoDepositable,
} from './errores-de-depositos.js';

/** Lo más que cabe en un depósito, para que la ventana y la transacción sigan siendo manejables. */
export const MAXIMO_DE_RECIBOS_POR_DEPOSITO = 200;

/** Un recibo directo tal como lo ve quien deposita (§24.8-E). */
export interface ReciboPorDepositar {
  id: string;
  numeroImpreso: string | null;
  forma: string;
  medio: string | null;
  estado: string;
  fecha: string;
  montoCentavos: number;
  moneda: string;
  /** El depósito vigente que ya lo ligó; nulo si está pendiente. */
  depositoDeEfectivoId: string | null;
}

/** El depósito de efectivo directo, ya cuadrado. Dinero en centavos. */
export interface DepositoDeEfectivo {
  id: string;
  cuentaBancariaId: string;
  movimientoId: string;
  fecha: string;
  totalDeRecibosCentavos: number;
  montoDepositadoCentavos: number;
  diferenciaCentavos: number;
  motivoDeDiferencia: string | null;
  referencia: string | null;
  /** Lo depositado sin recibo: ventas de contado y otros movimientos. */
  montoSinReciboCentavos: number;
  /** El resto de su fecha al depositar; nulo en los depósitos anteriores a CXC-DG-A. */
  habiaSinReciboCentavos: number | null;
  excesoCentavos: number;
  sobreElTopeCentavos: number;
  motivoDeExceso: string | null;
  /** Solo en el que corrige a otro. */
  reemplazaAId?: string | null;
  motivoDeCorreccion?: string | null;
  autorizacionId?: string | null;
  estado: 'vigente' | 'anulado';
  cobroIds: string[];
}

export interface CuadreDelDeposito {
  totalDeRecibosCentavos: number;
  /** Depositado menos cobrado: positivo es un sobrante, negativo un faltante. */
  diferenciaCentavos: number;
  motivoDeDiferencia: string | null;
}

function nombreDe({ numeroImpreso }: ReciboPorDepositar): string {
  return numeroImpreso ?? 'sin número';
}

function motivoDeNoDepositable(recibo: ReciboPorDepositar, moneda: string): string | null {
  if (recibo.forma !== 'directo' || recibo.medio !== 'efectivo') {
    return `el recibo ${nombreDe(recibo)} no es un cobro directo en efectivo.`;
  }
  if (recibo.estado !== 'vigente') return `el recibo ${nombreDe(recibo)} no está vigente.`;
  if (recibo.depositoDeEfectivoId !== null) return `el recibo ${nombreDe(recibo)} ya se depositó.`;
  if (recibo.montoCentavos <= 0) return `el efectivo del recibo ${nombreDe(recibo)} ya se devolvió.`;
  if (recibo.moneda !== moneda) return `el recibo ${nombreDe(recibo)} es de otra moneda.`;
  return null;
}

/**
 * Los recibos que se piden deben existir y estar pendientes de depositar: efectivo directo vigente, sin depósito y de
 * una misma moneda.
 * @throws DepositoSinRecibos, ReciboNoDepositable
 */
export function exigirRecibosDepositables(
  pedidos: readonly string[],
  encontrados: readonly ReciboPorDepositar[],
): void {
  if (pedidos.length === 0) return;
  if (new Set(pedidos).size !== pedidos.length) throw new ReciboNoDepositable('hay un recibo repetido.');
  if (encontrados.length !== pedidos.length) throw new ReciboNoDepositable('algún recibo no existe en la empresa.');
  const moneda = encontrados[0]!.moneda;
  for (const recibo of encontrados) {
    const motivo = motivoDeNoDepositable(recibo, moneda);
    if (motivo !== null) throw new ReciboNoDepositable(motivo);
  }
}

/** @throws DepositoSinRecibos si no lleva recibos ni dinero sin recibo, o si el total no es mayor que cero. */
export function totalDelDeposito(recibos: readonly ReciboPorDepositar[], montoSinReciboCentavos: number): number {
  const total = recibos.reduce((suma, { montoCentavos }) => suma + montoCentavos, montoSinReciboCentavos);
  if (total <= 0) throw new DepositoSinRecibos();
  return total;
}

/**
 * Cuadra lo depositado contra el total (recibos más lo sin recibo): si no coincide hace falta el motivo; si coincide no lo lleva.
 * @throws DiferenciaDeDepositoSinMotivo, MotivoDeDiferenciaSobrante
 */
export function cuadrarElDeposito(
  totalDeRecibosCentavos: number,
  {
    montoDepositadoCentavos,
    motivoDeDiferencia,
  }: { montoDepositadoCentavos: number; motivoDeDiferencia?: string | undefined },
): CuadreDelDeposito {
  const diferenciaCentavos = montoDepositadoCentavos - totalDeRecibosCentavos;
  const motivo = motivoDeDiferencia?.trim() || null;
  if (diferenciaCentavos !== 0 && motivo === null) throw new DiferenciaDeDepositoSinMotivo(totalDeRecibosCentavos);
  if (diferenciaCentavos === 0 && motivo !== null) throw new MotivoDeDiferenciaSobrante();
  return { totalDeRecibosCentavos, diferenciaCentavos, motivoDeDiferencia: motivo };
}

/**
 * El depósito no es futuro ni anterior al más reciente de sus recibos.
 * @throws FechaDeDepositoInvalida
 */
export function exigirFechaDelDeposito(fecha: string, recibos: readonly ReciboPorDepositar[], hoy: string): void {
  if (fecha > hoy) throw new FechaDeDepositoInvalida('La fecha del depósito no puede ser futura.');
  const masReciente = recibos.reduce((mayor, { fecha: f }) => (f > mayor ? f : mayor), '');
  if (fecha < masReciente) {
    throw new FechaDeDepositoInvalida(`El depósito no puede ser anterior a su recibo más reciente (${masReciente}).`);
  }
}

export const TRAMOS_DE_ANTIGUEDAD = ['hasta_2_dias', 'de_3_a_7_dias', 'de_8_a_30_dias', 'mas_de_30_dias'] as const;
export type TramoDeAntiguedad = (typeof TRAMOS_DE_ANTIGUEDAD)[number];

/** Los días enteros que lleva un recibo sin depositar (§24.8-E, reporte de efectivo sin depositar). */
export function diasSinDepositar(fecha: string, hoy: string): number {
  const dia = 86_400_000;
  return Math.max(0, Math.round((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${fecha}T00:00:00Z`)) / dia));
}

export function tramoDeAntiguedad(dias: number): TramoDeAntiguedad {
  if (dias <= 2) return 'hasta_2_dias';
  if (dias <= 7) return 'de_3_a_7_dias';
  return dias <= 30 ? 'de_8_a_30_dias' : 'mas_de_30_dias';
}
