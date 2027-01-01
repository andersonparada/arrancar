import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoDeEntrada } from '../../../dominio/devolucion-por-facturar.js';
import { MesCerrado, MesCerradoEnContabilidad } from '../../../dominio/errores-de-kardex.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import { tomarEntrada } from '../entradas-por-facturar/apoyo.js';
import type { DependenciasDeLigas } from './dependencias.js';

/** El día 1 del mes que sigue a `fecha`. */
function mesSiguiente(fecha: string): string {
  const [anio, mes] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio!, mes!, 1)).toISOString().slice(0, 10);
}

/**
 * La fecha, o el primer día abierto en Inventarios y en Contabilidad si su mes está cerrado (los meses cerrados no se
 * reabren).
 * @throws MesCerrado si no hay ningún mes abierto hasta hoy.
 */
export async function primerDiaAbierto(
  dependencias: DependenciasDelKardex,
  operador: Operador,
  fecha: string,
): Promise<string> {
  const { cierres, periodosContables, reloj } = dependencias;
  const hoy = await reloj.hoy(operador);
  for (let dia = fecha; dia <= hoy; dia = mesSiguiente(dia)) {
    if (await cierres.estaCerrado(periodoDe(dia))) continue;
    if ((await periodosContables.estadoDe(operador, dia)).abierta) return dia;
  }
  throw new MesCerrado(periodoDe(fecha));
}

/** @throws MesCerrado, MesCerradoEnContabilidad si el mes de `fecha` no admite cambios. */
export async function exigirMesAbierto(
  { cierres, periodosContables }: DependenciasDelKardex,
  operador: Operador,
  fecha: string,
): Promise<void> {
  if (await cierres.estaCerrado(periodoDe(fecha))) throw new MesCerrado(periodoDe(fecha));
  const contable = await periodosContables.estadoDe(operador, fecha);
  if (!contable.abierta) throw new MesCerradoEnContabilidad(periodoDe(fecha), { definitivo: contable.definitiva });
}

/** Toma las filas de las entradas, en orden por id. @throws RecursoNoEncontrado si no ve alguna. */
export async function tomarEntradas(
  dependencias: DependenciasDeLigas,
  entradaIds: readonly string[],
): Promise<Map<string, DocumentoGuardado>> {
  const entradas = new Map<string, DocumentoGuardado>();
  for (const id of [...new Set(entradaIds)].sort()) entradas.set(id, await tomarEntrada(dependencias, id));
  return entradas;
}

/** Los saldos de esas entradas, por movimiento. */
export async function saldosDe(
  { entradas }: DependenciasDeLigas,
  entradaIds: Iterable<string>,
): Promise<Map<string, SaldoDeEntrada>> {
  const saldos = new Map<string, SaldoDeEntrada>();
  for (const id of entradaIds) for (const saldo of await entradas.saldos(id)) saldos.set(saldo.movimientoId, saldo);
  return saldos;
}

export function exigirDeLaMap<T>(mapa: ReadonlyMap<string, T>, id: string, que: string): T {
  const valor = mapa.get(id);
  if (valor === undefined) throw new RecursoNoEncontrado(que);
  return valor;
}
