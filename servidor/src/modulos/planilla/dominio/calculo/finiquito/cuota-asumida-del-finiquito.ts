import { basesDe, disponibleDe } from '../bases.js';
import { calcularIgssLaboral, type ContextoDeCuotas } from '../cuotas.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';

/** La cuota laboral no se toma del aguinaldo, el Bono 14 ni la indemnización (§37.16, 1). */
const SIN_CUOTA_LABORAL: ReadonlySet<string> = new Set(['aguinaldo', 'bono_14', 'indemnizacion']);

/** Cuánto descuenta la cuota y cuánto le toca: lo que no cabe en lo salarial o lo que se le bajó a mano lo asume el patrono. */
function repartoDeLaCuota(lineas: readonly LineaCalculada[], cuota: LineaCalculada, contexto: ContextoDeCuotas) {
  const salarial = disponibleDe(lineas.filter((linea) => !SIN_CUOTA_LABORAL.has(linea.naturaleza)));
  const ajustada = cuota.origen === 'ajuste_manual';
  const legal = ajustada ? calcularIgssLaboral(contexto, basesDe(lineas).seguridadSocial) : null;
  const propia = cuota.monto + (ajustada ? 0 : cuota.pendienteNoDescontado);
  const monto = Math.min(propia, salarial);
  return { monto, asumido: (ajustada ? (legal?.monto ?? 0) : propia) - monto };
}

/**
 * E4 en el finiquito: la línea de la cuota queda con lo que se descuenta y el resto va en `igss_laboral_asumida`, sin
 * cobrarse después. El par de la condonación y el reintegro no son dinero del que se tome.
 */
export function asumirLaCuotaDelFiniquito(lineas: LineaCalculada[], contexto: ContextoDeCuotas): LineaCalculada[] {
  const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral');
  if (cuota === undefined) return lineas;
  const { monto, asumido } = repartoDeLaCuota(lineas, cuota, contexto);
  if (asumido <= 0) return lineas;
  const asumida = lineaDe(contexto.conceptoDeSistema('igss_laboral_asumida'), {
    monto: asumido,
    origen: 'sistema',
    base: cuota.base,
    valor: cuota.valor,
  });
  const recortada = { ...cuota, monto, pendienteNoDescontado: 0 };
  return [...lineas.map((linea) => (linea === cuota ? recortada : linea)), asumida];
}
