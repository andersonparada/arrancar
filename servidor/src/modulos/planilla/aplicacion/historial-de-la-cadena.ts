import { provisionadoDeLaCadena } from '../dominio/calculo/finiquito/provisionado.js';
import type { HistorialDeLaPersona, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

type RelacionDelHistorial = Pick<RelacionPorLiquidar, 'antiguedadDesde' | 'cadena'>;

/** ¿Entra lo anotado? Desde la antigüedad y, si dice de qué relación es, solo de una de la cadena. */
function filtroDeLaCadena({ antiguedadDesde, cadena }: RelacionDelHistorial) {
  const relaciones = new Set((cadena ?? []).map(({ relacionId }) => relacionId));
  return ({ hasta, relacionId }: { hasta: string; relacionId?: string }): boolean =>
    hasta >= antiguedadDesde && (relacionId === undefined || relaciones.size === 0 || relaciones.has(relacionId));
}

/**
 * El historial recortado a la cadena de antigüedad: lo anterior a ella no cuenta (§23.7.4) ni lo pagado por una relación
 * de la persona que no enlaza con esta. Con el saldo inicial descartado (su corte es anterior a la antigüedad), también
 * se descartan sus provisiones.
 */
export function historialDeLaCadena(historial: HistorialDeLaPersona, relacion: RelacionDelHistorial) {
  const dentro = filtroDeLaCadena(relacion);
  const { antiguedadDesde } = relacion;
  const saldo = historial.saldoInicial;
  const saldoEntra = saldo !== undefined && saldo.fechaDeCorte >= antiguedadDesde;
  return {
    ...(saldoEntra ? { saldoInicial: saldo } : {}),
    historial: historial.recibos.filter(({ hasta }) => hasta >= antiguedadDesde),
    pagos: historial.pagos.filter(dentro),
    goces: historial.goces.filter(dentro),
    anotaciones: historial.anotaciones,
    provisionado:
      historial.provisionado ??
      provisionadoDeLaCadena({
        lineas: historial.provisiones.filter(dentro),
        desde: antiguedadDesde,
        alCorte: saldoEntra ? historial.provisionesDelSaldo : undefined,
      }),
  };
}
