import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeFechaDeHoy } from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { MesDeSalidaCerrado } from '../../../dominio/salidas/errores-de-salidas.js';
import {
  causaDeHoyAlCorregir,
  fechaDeLaReversa,
  fechaDelDineroDeLaCompra,
} from '../../../dominio/salidas/fechas-del-dinero-de-compras.js';
import type { DependenciasDeCompras } from './dependencias-de-entradas.js';

async function loDelDia({ conteos, periodos }: DependenciasDeCompras, operador: Operador, fecha: string) {
  const ultimoConteo = await conteos.fechaDelUltimo();
  const { abierta: mesAbierto } = await periodos.estadoDe(operador, fecha);
  return { fecha, ultimoConteo, mesAbierto };
}

interface DiaPedido {
  /** El día real. */
  fecha: string;
  /** Al corregir: la reversa ya se fue a hoy por esto. */
  causaDeHoy?: CausaDeFechaDeHoy | null | undefined;
}

/** Con qué fecha se mueve el dinero. @throws MesDeSalidaCerrado si tendría que ser hoy y el mes de hoy está cerrado. */
export async function fechaParaMover(
  dependencias: DependenciasDeCompras,
  operador: Operador,
  { fecha: real, causaDeHoy }: DiaPedido,
): Promise<{ fecha: string; hoy: string; causa: CausaDeFechaDeHoy | null }> {
  const hoy = await dependencias.reloj.hoy(operador);
  const dia =
    causaDeHoy && real !== hoy
      ? { fecha: hoy, causa: causaDeHoy }
      : fechaDelDineroDeLaCompra({ ...(await loDelDia(dependencias, operador, real)), hoy });
  if (dia.causa && !(await dependencias.periodos.estadoDe(operador, hoy)).abierta) throw new MesDeSalidaCerrado();
  return { ...dia, hoy };
}

export async function fechaParaRevertir(
  dependencias: DependenciasDeCompras,
  operador: Operador,
  { original, reemplazo }: { original: string; reemplazo?: string | undefined },
): Promise<{ fecha: string; hoy: string; causaDeHoy: CausaDeFechaDeHoy | null }> {
  const hoy = await dependencias.reloj.hoy(operador);
  const anterior = await loDelDia(dependencias, operador, original);
  const causaDeHoy = reemplazo
    ? causaDeHoyAlCorregir([anterior, await loDelDia(dependencias, operador, reemplazo)])
    : null;
  const fecha = causaDeHoy ? hoy : fechaDeLaReversa({ ...anterior, hoy });
  return { fecha, hoy, causaDeHoy };
}
