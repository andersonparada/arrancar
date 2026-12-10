import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { aCentavos, deCentavos } from '../dominio/centavos.js';
import { diaAnteriorA } from './calculo-de-reporte-de-movimientos.js';
import type { SaldoDeUnaMoneda } from './dto/reportes-por-concepto.dto.js';
import type { TiposDeCambioDeBancos } from './puertos/puertos-de-moneda.js';

/** Cuánto más (o menos) valen en quetzales los saldos extranjeros al tipo de un día que a lo que costaron, en centavos. */
export interface RevaluacionDelEfectivo {
  alInicio: number;
  alFinal: number;
}

/** Lo que el flujo necesita para presentar los saldos al tipo de cierre y la línea de efecto del tipo de cambio. */
export interface EfectoDelTipoDeCambio {
  /** Revaluación al día anterior al inicio y al final del rango. */
  revaluacion: RevaluacionDelEfectivo;
  /** Variación de la revaluación en el rango: lo que el reporte muestra como efecto de las variaciones del tipo. */
  efecto: string;
}

const SIN_REVALUACION: RevaluacionDelEfectivo = { alInicio: 0, alFinal: 0 };

/** Una fecha que todavía no llega se reemplaza por hoy: no hay tipo de cambio del futuro. */
const antesDeHoy = (fecha: string, hoy: string): string => (fecha > hoy ? hoy : fecha);

/**
 * El tipo de cierre de una fecha para un saldo; si el saldo y su costo son cero no hace falta ni se consulta.
 * @throws TipoDeCambioNoDisponible si no hay tipo utilizable: el reporte no inventa uno.
 */
async function revaluarUnSaldo(
  tipos: TiposDeCambioDeBancos,
  { moneda, fecha, saldo, costo }: { moneda: string; fecha: string; saldo: string; costo: string },
): Promise<number> {
  if (aCentavos(saldo) === 0 && aCentavos(costo) === 0) return 0;
  const vigente = await tipos.vigente(moneda, fecha);
  return TipoDeCambio.crear(vigente.referencia).aQuetzales(aCentavos(saldo)) - aCentavos(costo);
}

/**
 * Revalúa el efectivo en moneda extranjera (NIC 7): cada saldo se lleva al tipo de referencia del día anterior al inicio y
 * del final del rango, y se resta lo que costó (la suma de los equivalentes guardados en cada movimiento). La diferencia
 * entre las dos revaluaciones es el efecto de las variaciones en el tipo de cambio sobre el efectivo.
 * Una fecha futura (el mes en curso) se lleva a hoy, porque el tipo de mañana no existe. Sin saldos extranjeros no
 * consulta nada.
 */
export async function revaluarElEfectivo(
  tipos: TiposDeCambioDeBancos,
  { saldos, desde, hasta, hoy }: { saldos: readonly SaldoDeUnaMoneda[]; desde: string; hasta: string; hoy: string },
): Promise<EfectoDelTipoDeCambio> {
  const total = { ...SIN_REVALUACION };
  for (const saldo of saldos) {
    total.alInicio += await revaluarUnSaldo(tipos, {
      moneda: saldo.moneda,
      fecha: antesDeHoy(diaAnteriorA(desde), hoy),
      saldo: saldo.alInicio,
      costo: saldo.alInicioEnQuetzales,
    });
    total.alFinal += await revaluarUnSaldo(tipos, {
      moneda: saldo.moneda,
      fecha: antesDeHoy(hasta, hoy),
      saldo: saldo.alFinal,
      costo: saldo.alFinalEnQuetzales,
    });
  }
  return { revaluacion: total, efecto: deCentavos(total.alFinal - total.alInicio) };
}
