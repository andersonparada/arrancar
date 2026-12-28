import { diasGanados } from '../dominio/calculo/finiquito/promedios.js';
import { provisionadoDeLaCadena } from '../dominio/calculo/finiquito/provisionado.js';
import type { HistorialDeLaPersona, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

type RelacionDelHistorial = Pick<RelacionPorLiquidar, 'relacionId' | 'antiguedadDesde' | 'cadena'>;

/** Lo que dice de qué relación es cada anotación y, en un pago posterior al cierre del período, a cuál cuenta. */
type Anotado = { hasta: string; relacionId?: string; cuentaPara?: string };

/** ¿Entra lo anotado? Desde la antigüedad y, si dice de qué relación es, de una de la cadena o si cuenta para esta. */
function filtroDeLaCadena({ relacionId: propia, antiguedadDesde, cadena }: RelacionDelHistorial) {
  const relaciones = new Set((cadena ?? []).map(({ relacionId }) => relacionId));
  const esDeLaCadena = (relacionId: string | undefined): boolean =>
    relacionId === undefined || relaciones.size === 0 || relaciones.has(relacionId);
  return ({ hasta, relacionId, cuentaPara }: Anotado): boolean =>
    hasta >= antiguedadDesde && (esDeLaCadena(relacionId) || cuentaPara === propia);
}

/**
 * El historial recortado a la cadena de antigüedad: lo anterior a ella no cuenta (§23.7.4) ni lo pagado por una relación
 * de la persona que no enlaza con esta (salvo lo que pagó
 * después de cerrar el período y cuenta para esta). Con el saldo inicial descartado (su corte es anterior a la antigüedad), también
 * se descartan sus provisiones.
 */
export function historialDeLaCadena(historial: HistorialDeLaPersona, relacion: RelacionDelHistorial) {
  const dentro = filtroDeLaCadena(relacion);
  const { antiguedadDesde, cadena } = relacion;
  const saldo = historial.saldoInicial;
  const saldoEntra = saldo !== undefined && saldo.fechaDeCorte >= antiguedadDesde;
  return {
    ...(saldoEntra ? { saldoInicial: saldo } : {}),
    historial: historial.recibos.filter(
      (recibo) => recibo.hasta >= antiguedadDesde && diasGanados(recibo, cadena).deLaCadena.length > 0,
    ),
    pagos: historial.pagos.filter(dentro),
    goces: historial.goces.filter(dentro),
    anotaciones: historial.anotaciones,
    asuetos: historial.asuetos,
    provisionado:
      historial.provisionado ??
      provisionadoDeLaCadena({
        lineas: historial.provisiones.filter(dentro),
        desde: antiguedadDesde,
        alCorte: saldoEntra ? historial.provisionesDelSaldo : undefined,
      }),
  };
}
