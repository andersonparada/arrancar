import { basesDe, disponibleDe } from '../bases.js';
import { calcularIgssLaboral, type ContextoDeCuotas } from '../cuotas.js';
import { lineaDe } from '../lineas.js';
import type { AvisoDeRecibo, LineaCalculada } from '../salida.js';

/** La cuota laboral y el ISR no se toman del aguinaldo, el Bono 14 ni la indemnización (§37.16, 1). */
const FUERA_DE_LO_SALARIAL: ReadonlySet<string> = new Set(['aguinaldo', 'bono_14', 'indemnizacion']);

const salarialDe = (lineas: readonly LineaCalculada[]): number =>
  disponibleDe(lineas.filter((linea) => !FUERA_DE_LO_SALARIAL.has(linea.naturaleza)));

/** Cuánto descuenta la cuota y cuánto le toca: lo que no cabe en lo salarial o lo que se le bajó a mano lo asume el patrono. */
function repartoDeLaCuota(lineas: readonly LineaCalculada[], cuota: LineaCalculada, contexto: ContextoDeCuotas) {
  const ajustada = cuota.origen === 'ajuste_manual';
  const legal = ajustada ? calcularIgssLaboral(contexto, basesDe(lineas).seguridadSocial) : null;
  const propia = cuota.monto + (ajustada ? 0 : cuota.pendienteNoDescontado);
  const monto = Math.min(propia, salarialDe(lineas));
  return { monto, asumido: (ajustada ? (legal?.monto ?? 0) : propia) - monto };
}

/**
 * E4 en el finiquito: la línea de la cuota queda con lo que se descuenta y el resto va en `igss_laboral_asumida`, sin
 * cobrarse después. El par de la condonación y el reintegro no son dinero del que se tome.
 */
function asumirLaCuota(lineas: LineaCalculada[], contexto: ContextoDeCuotas): LineaCalculada[] {
  const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral');
  if (cuota === undefined) return lineas;
  const { monto, asumido } = repartoDeLaCuota(lineas, cuota, contexto);
  if (asumido <= 0 && monto === cuota.monto) return lineas;
  const recortadas = lineas.map((linea) => (linea === cuota ? { ...cuota, monto, pendienteNoDescontado: 0 } : linea));
  if (asumido <= 0) return recortadas;
  const asumida = lineaDe(contexto.conceptoDeSistema('igss_laboral_asumida'), {
    monto: asumido,
    origen: 'sistema',
    base: cuota.base,
    valor: cuota.valor,
  });
  return [...recortadas, asumida];
}

/**
 * El ISR se toma solo de lo salarial que queda tras la cuota. Lo que no cabe queda pendiente en la línea: no se
 * descuenta, no baja la base del embargo, el patrono no lo asume en automático y se avisa al contador.
 */
function recortarElIsr(lineas: LineaCalculada[]): { lineas: LineaCalculada[]; avisos: AvisoDeRecibo[] } {
  const isr = lineas.find((linea) => linea.naturaleza === 'isr');
  if (isr === undefined) return { lineas, avisos: [] };
  const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral')?.monto ?? 0;
  const pedido = isr.monto + isr.pendienteNoDescontado;
  const monto = Math.min(pedido, Math.max(0, salarialDe(lineas) - cuota));
  return {
    lineas: lineas.map((linea) => (linea === isr ? { ...isr, monto, pendienteNoDescontado: pedido - monto } : linea)),
    avisos: monto < pedido ? [{ codigo: 'isr_sin_descontar_en_la_liquidacion', detalle: null }] : [],
  };
}

/**
 * Lo de ley del finiquito, antes de medir embargos y descuentos (§37.19, 1): primero la cuota laboral hasta donde alcance
 * lo salarial y después el ISR con lo que quede. Solo lo que de verdad se descuenta cuenta como «retenido de ley».
 */
export function retenerLoDeLeyDelFiniquito(
  lineas: LineaCalculada[],
  contexto: ContextoDeCuotas,
): { lineas: LineaCalculada[]; avisos: AvisoDeRecibo[] } {
  return recortarElIsr(asumirLaCuota(lineas, contexto));
}
