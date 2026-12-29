import { saldosPorRubro, type CuentaDeEstado } from '../../../dominio/estados/estado.js';
import type { RangoDeFechas } from '../../puertos/puertos-de-reportes.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import type { DependenciasDeEstados } from './dependencias-de-estados.js';

/**
 * Lo que una apertura a mitad de año dentro del rango trae en las cuentas de resultados: lo ganado y gastado antes de que
 * empezara la contabilidad. Los ingresos y los gastos van en positivo.
 */
export interface AperturaConResultados {
  /** `dd/mm/aaaa`: el día en que empezó la contabilidad. */
  desdeCuando: string;
  ingresosCentavos: number;
  gastosCentavos: number;
}

export const netoDeLaApertura = (apertura: AperturaConResultados): number =>
  apertura.ingresosCentavos - apertura.gastosCentavos;

/** El efecto en el resultado de cada rubro que trae la apertura del rango (positivo suma, negativo resta). */
async function efectosPorRubro(
  { consultas }: Pick<DependenciasDeEstados, 'consultas'>,
  rango: RangoDeFechas,
  cuentas: readonly CuentaDeEstado[],
): Promise<number[]> {
  const saldos = await consultas.saldosLlevadosAlResultado(rango, { conCierre: false });
  const deResultados = cuentas.filter((cuenta) => cuenta.tipo === 'resultados');
  return saldosPorRubro(deResultados, saldos).map(({ saldoCentavos }) => -saldoCentavos);
}

/** La apertura del rango, si es de mitad de año y trae resultados; si no, nulo (la del 1 de enero es de años anteriores). */
export async function aperturaDelRango(
  dependencias: Pick<DependenciasDeEstados, 'consultas' | 'inicios'>,
  rango: RangoDeFechas,
  cuentas: readonly CuentaDeEstado[],
): Promise<AperturaConResultados | null> {
  const efectos = await efectosPorRubro(dependencias, rango, cuentas);
  const inicio = await dependencias.inicios.obtener();
  if (efectos.length === 0 || !inicio) return null;
  const sumar = (signo: 1 | -1) =>
    efectos.filter((efecto) => Math.sign(efecto) === signo).reduce((total, efecto) => total + efecto * signo, 0);
  return { desdeCuando: fechaCorta(inicio.fecha), ingresosCentavos: sumar(1), gastosCentavos: sumar(-1) };
}
