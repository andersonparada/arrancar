import { saldosPorRubro, type CuentaDeEstado } from '../../../dominio/estados/estado.js';
import type { RangoDeFechas } from '../../puertos/puertos-de-reportes.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import type { DependenciasDeEstados } from './dependencias-de-estados.js';

/**
 * Lo que una apertura a mitad de año dentro del rango trae de resultados: lo ganado y gastado antes de que empezara la
 * contabilidad. Los ingresos y los gastos van en positivo.
 */
export interface AperturaConResultados {
  /** `dd/mm/aaaa`: el día en que empezó la contabilidad. */
  desdeCuando: string;
  ingresosCentavos: number;
  gastosCentavos: number;
  /**
   * Lo que vino en una sola cifra en «Resultado del ejercicio» (ganancia en positivo). No está en ingresos ni gastos: el
   * estado de resultados y el flujo no lo suman.
   */
  enUnaCifraCentavos: number;
}

export const netoDeLaApertura = (apertura: AperturaConResultados): number =>
  apertura.ingresosCentavos - apertura.gastosCentavos;

/** Si la apertura trae ventas o gastos detallados en sus cuentas. */
export const hayDetalle = ({ ingresosCentavos, gastosCentavos }: AperturaConResultados): boolean =>
  ingresosCentavos !== 0 || gastosCentavos !== 0;

/** El efecto en el resultado de cada rubro de las cuentas dadas (positivo suma, negativo resta). */
const efectosPorRubro = (cuentas: readonly CuentaDeEstado[], saldos: ReadonlyMap<string, number>): number[] =>
  saldosPorRubro(cuentas, saldos).map(({ saldoCentavos }) => -saldoCentavos);

const sumar = (efectos: readonly number[]) => efectos.reduce((total, efecto) => total + efecto, 0);

/** La apertura del rango, si es de mitad de año y trae resultados; si no, nulo (la del 1 de enero es de años anteriores). */
export async function aperturaDelRango(
  dependencias: Pick<DependenciasDeEstados, 'consultas' | 'inicios'>,
  rango: RangoDeFechas,
  cuentas: readonly CuentaDeEstado[],
): Promise<AperturaConResultados | null> {
  const saldos = await dependencias.consultas.saldosLlevadosAlResultado(rango, { conCierre: false });
  const deResultados = cuentas.filter((cuenta) => cuenta.tipo === 'resultados');
  const enUnaCifra = cuentas.filter((cuenta) => cuenta.rubro === 'resultado_del_ejercicio');
  const efectos = efectosPorRubro(deResultados, saldos);
  const enUnaCifraCentavos = sumar(efectosPorRubro(enUnaCifra, saldos));
  const inicio = await dependencias.inicios.obtener();
  if (!inicio || (efectos.length === 0 && enUnaCifraCentavos === 0)) return null;
  return {
    desdeCuando: fechaCorta(inicio.fecha),
    ingresosCentavos: sumar(efectos.filter((efecto) => efecto > 0)),
    gastosCentavos: -sumar(efectos.filter((efecto) => efecto < 0)),
    enUnaCifraCentavos,
  };
}
