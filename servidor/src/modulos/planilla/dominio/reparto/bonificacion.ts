import type { LineaCalculada } from '../calculo/salida.js';
import type { Ganado } from './ganado.js';
import { acumular, totalDe } from './por-pesos.js';
import { DE_LA_PERSONA, type Bolsa } from './tipos.js';
import type { TrabajoOrdenado } from './trabajo-ordenado.js';

const DIEZMILESIMAS = 10_000;

/** Lo que ya se repartió del recibo y de lo que sale la bonificación. */
export interface RepartoDeLosDias {
  trabajo: TrabajoOrdenado;
  ganado: Ganado;
  /** Las líneas que pagan días sin trabajarlos (séptimo, asueto, permiso) con lo que le tocó a cada tarjeta. */
  pagadosSinTrabajo: readonly { linea: LineaCalculada; bolsa: Bolsa }[];
  /** El sueldo repartido, en diezmilésimas de día; nulo en quien no tiene sueldo. */
  diasDelSueldo: Bolsa | null;
}

/** Los días que cuenta una fecha: los de la asistencia; sin ella (novedades a mano), uno. */
const cuentaDeLaFecha = (fecha: string, trabajo: TrabajoOrdenado): number =>
  Math.max(0, ...trabajo.deLaFecha(fecha).map(({ cuentaDelDia }) => cuentaDelDia)) || DIEZMILESIMAS;

/** Cada día que el recibo paga, repartido según lo que ganó cada labor en él. */
function diasTrabajados({ trabajo, ganado }: RepartoDeLosDias): Bolsa {
  const pesos: Bolsa = new Map();
  for (const fecha of ganado.fechas()) {
    const delDia = ganado.deLaFecha(fecha);
    const total = totalDe(delDia);
    if (total <= 0) continue;
    const cuenta = cuentaDeLaFecha(fecha, trabajo);
    acumular(pesos, new Map([...delDia].map(([clave, monto]) => [clave, (cuenta * monto) / total])));
  }
  return pesos;
}

/** Los días que la línea paga: el séptimo, los acreditados entre el divisor; los demás, su cantidad. */
function diasDeLaLinea({ claveDeSistema, cantidad, valor }: LineaCalculada): number {
  const dias = Number(cantidad ?? 0);
  return claveDeSistema === 'septimo_dia' ? Math.min(1, dias / Number(valor)) : dias;
}

function diasSinTrabajo(pagados: RepartoDeLosDias['pagadosSinTrabajo']): Bolsa {
  const pesos: Bolsa = new Map();
  for (const { linea, bolsa } of pagados) {
    const dias = diasDeLaLinea(linea) * DIEZMILESIMAS;
    const total = totalDe(bolsa);
    const deLaLinea =
      total > 0
        ? new Map([...bolsa].map(([clave, monto]) => [clave, (dias * monto) / total]))
        : new Map([[DE_LA_PERSONA, dias]]);
    acumular(pesos, deLaLinea);
  }
  return pesos;
}

/**
 * La bonificación va por día y, dentro del día, por lo ganado en cada labor; la del descanso sigue el reparto del séptimo y
 * la del asueto, el del asueto. Con sueldo sigue el reparto del sueldo.
 */
export function pesosDeLaBonificacion(datos: RepartoDeLosDias): Bolsa {
  if (datos.diasDelSueldo) return datos.diasDelSueldo;
  const pesos = diasTrabajados(datos);
  acumular(pesos, diasSinTrabajo(datos.pagadosSinTrabajo));
  return datos.trabajo.ordenar(pesos);
}
