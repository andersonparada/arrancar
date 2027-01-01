import { ejercicioDe } from '../../../dominio/hechos/costo-con-fecha.js';
import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { aAjustes, contrapartidaDelCosto, type Contrapartida } from './cuenta-del-costo-manual.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { esDeResultados } from './vuelta-de-costo-manual.js';

async function contrapartidas(dependencias: DependenciasDeHechos, plan: PartidaPlanificada): Promise<Contrapartida[]> {
  const dia = await dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
  const resueltas: Contrapartida[] = [];
  for (const linea of plan.lineas) {
    const sinFecha = { linea, vaAAjustes: false };
    resueltas.push(linea.costoConFecha ? await contrapartidaDelCosto(dependencias, linea, ejercicioDe(dia)) : sinFecha);
  }
  return resueltas;
}

/**
 * En un bien de control la otra línea es el gasto del concepto: de resultados, también va a ajustes, como al anularlo;
 * si no, la partida inflaría los ingresos y los gastos de este año.
 */
async function conElGastoDelControl(
  dependencias: DependenciasDeHechos,
  { salidaDePuente, lineas }: PartidaPlanificada,
): Promise<PartidaPlanificada['lineas']> {
  if (!salidaDePuente) return lineas;
  const gasto = lineas.find((linea) => linea.rol === 'gasto_por_concepto')!;
  if (!(await esDeResultados(dependencias, gasto))) return lineas;
  return lineas.map((linea) => (linea === gasto ? aAjustes(linea) : linea));
}

/**
 * La contrapartida de un costo manual: al anular, la cuenta que lo registró (CT-ORI-v); y de un año anterior y de
 * resultados, ajustes de ejercicios anteriores en el mismo lado y por el mismo monto, para no cambiar el resultado de
 * este año (CT-ORI-l). La partida no corrige la declaración: deja el aviso.
 * @throws FaltaEnlace si la procedencia, el concepto o los ajustes no tienen cuenta.
 */
export async function costoManualDeOtroAnio(
  dependencias: DependenciasDeHechos,
  plan: PartidaPlanificada,
): Promise<PartidaPlanificada> {
  if (!plan.lineas.some((linea) => linea.costoConFecha)) return plan;
  const resueltas = await contrapartidas(dependencias, plan);
  const conCuentas = { ...plan, lineas: resueltas.map(({ linea }) => linea) };
  if (!resueltas.some(({ vaAAjustes }) => vaAAjustes)) return conCuentas;
  const lineas = await conElGastoDelControl(dependencias, conCuentas);
  return { ...conCuentas, lineas, aviso: 'costo_de_activo_de_ejercicio_anterior' };
}
