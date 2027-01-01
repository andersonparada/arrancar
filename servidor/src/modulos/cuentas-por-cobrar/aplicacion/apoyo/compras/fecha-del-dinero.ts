import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeFechaDeHoy } from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { MesDeSalidaCerrado } from '../../../dominio/salidas/errores-de-salidas.js';
import { fechaDeLaReversa, fechaDelDineroDeLaCompra } from '../../../dominio/salidas/fechas-del-dinero-de-compras.js';
import type { DependenciasDeCompras } from './dependencias-de-entradas.js';

async function loDelDia({ conteos, periodos }: DependenciasDeCompras, operador: Operador, fecha: string) {
  const ultimoConteo = await conteos.fechaDelUltimo();
  const { abierta: mesAbierto } = await periodos.estadoDe(operador, fecha);
  return { fecha, ultimoConteo, mesAbierto };
}

/** Con qué fecha se mueve el dinero. @throws MesDeSalidaCerrado si tendría que ser hoy y el mes de hoy está cerrado. */
export async function fechaParaMover(
  dependencias: DependenciasDeCompras,
  operador: Operador,
  real: string,
): Promise<{ fecha: string; hoy: string; causa: CausaDeFechaDeHoy | null }> {
  const hoy = await dependencias.reloj.hoy(operador);
  const dia = fechaDelDineroDeLaCompra({ ...(await loDelDia(dependencias, operador, real)), hoy });
  if (dia.causa && !(await dependencias.periodos.estadoDe(operador, hoy)).abierta) throw new MesDeSalidaCerrado();
  return { ...dia, hoy };
}

export async function fechaParaRevertir(
  dependencias: DependenciasDeCompras,
  operador: Operador,
  original: string,
): Promise<{ fecha: string; hoy: string }> {
  const hoy = await dependencias.reloj.hoy(operador);
  return { fecha: fechaDeLaReversa({ ...(await loDelDia(dependencias, operador, original)), hoy }), hoy };
}
