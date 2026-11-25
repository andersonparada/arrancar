import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { sumarMeses } from '../../../dominio/aviso-de-inscripcion.js';
import { cuotasDelCalendario } from '../../../dominio/calendario-de-renta.js';
import {
  cuotasDelContrato,
  cuotasQueFaltan,
  MESES_PARA_EXTENDER,
  reglasDelCalendarioDe,
} from '../../../dominio/calendario-del-contrato.js';
import type { Contrato } from '../../../dominio/contrato.js';
import { CuotaDeRenta } from '../../../dominio/cuota-de-renta.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

type Dependencias = Pick<DependenciasDeContratos, 'cuotas' | 'reloj' | 'consultasDeCuotas' | 'contratos'>;

/** Las cuotas de un contrato que acaba de registrarse, desde su inicio hasta el fin o el horizonte. */
export async function generarElCalendario(
  dependencias: Dependencias,
  operador: Operador,
  contrato: Contrato,
): Promise<CuotaDeRenta[]> {
  const cuotas = cuotasDelContrato(contrato, await dependencias.reloj.hoy(operador));
  await dependencias.cuotas.agregar(cuotas);
  return cuotas;
}

/**
 * Tras editar la renta o las fechas: reemplaza solo las cuotas pendientes que vencen desde hoy. Las documentadas, las
 * omitidas y las vencidas quedan como están. Devuelve todas las cuotas que quedan.
 */
export async function regenerarElCalendario(
  dependencias: Dependencias,
  operador: Operador,
  contrato: Contrato,
): Promise<CuotaDeRenta[]> {
  const hoy = await dependencias.reloj.hoy(operador);
  const existentes = await dependencias.cuotas.todasDelContrato(contrato.id.valor);
  const esReemplazable = (cuota: CuotaDeRenta) => {
    const { estado, vencimiento } = cuota.instantanea();
    return estado === 'pendiente' && vencimiento >= hoy;
  };
  const conservadas = existentes.filter((cuota) => !esReemplazable(cuota));
  await dependencias.cuotas.quitar(existentes.filter(esReemplazable));
  const reglas = reglasDelCalendarioDe(contrato, hoy);
  const previstas = reglas ? cuotasDelCalendario(reglas) : [];
  const faltan = cuotasQueFaltan(
    previstas,
    conservadas.map((cuota) => cuota.instantanea()),
    hoy,
  ).map((prevista) => CuotaDeRenta.desdeElCalendario(contrato, prevista));
  await dependencias.cuotas.agregar(faltan);
  return [...conservadas, ...faltan];
}

interface OmisionDeCuotas {
  contrato: Contrato;
  operador: Operador;
  motivo: string;
  /** Solo las que empiezan después de este día; sin él, todas las pendientes. */
  empezadasDespuesDe?: string;
}

/** Las cuotas pendientes que ya no tienen sentido (contrato terminado o anulado) pasan a omitidas con su motivo. */
export async function omitirLasPendientes(
  dependencias: Pick<Dependencias, 'cuotas'>,
  { contrato, operador, motivo, empezadasDespuesDe }: OmisionDeCuotas,
): Promise<string[]> {
  const todas = await dependencias.cuotas.todasDelContrato(contrato.id.valor);
  const omitidas: string[] = [];
  for (const cuota of todas) {
    const { estado, periodoDesde } = cuota.instantanea();
    if (estado !== 'pendiente' || (empezadasDespuesDe !== undefined && periodoDesde <= empezadasDespuesDe)) continue;
    cuota.omitir({ motivo, usuarioId: operador.usuarioId, cuando: new Date() });
    await dependencias.cuotas.guardar(cuota);
    omitidas.push(cuota.id.valor);
  }
  return omitidas;
}

/**
 * Extiende de 24 en 24 meses el calendario de los contratos vigentes sin fecha de fin (o con prórroga automática) cuando
 * le quedan menos de doce meses. Es idempotente: con la fila del contrato bloqueada se leen las cuotas que hay, y solo
 * se agregan las que empiezan después de lo ya cubierto.
 * @returns cuántos contratos se extendieron.
 */
export async function extenderLosCalendarios(dependencias: Dependencias, operador: Operador): Promise<number> {
  const hoy = await dependencias.reloj.hoy(operador);
  const pendientes = await dependencias.consultasDeCuotas.calendariosPorExtender(sumarMeses(hoy, MESES_PARA_EXTENDER));
  let extendidos = 0;
  for (const { contratoId } of pendientes) {
    const contrato = await dependencias.contratos.buscarBloqueando(Identificador.desde(contratoId));
    if (!contrato || contrato.instantanea().estado !== 'vigente') continue;
    const existentes = await dependencias.cuotas.todasDelContrato(contratoId);
    const reglas = reglasDelCalendarioDe(contrato, hoy);
    const faltan = cuotasQueFaltan(
      reglas ? cuotasDelCalendario(reglas) : [],
      existentes.map((cuota) => cuota.instantanea()),
      '',
    ).map((prevista) => CuotaDeRenta.desdeElCalendario(contrato, prevista));
    await dependencias.cuotas.agregar(faltan);
    if (faltan.length > 0) extendidos++;
  }
  return extendidos;
}
