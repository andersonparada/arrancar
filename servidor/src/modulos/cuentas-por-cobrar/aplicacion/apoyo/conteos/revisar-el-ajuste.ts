import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConteoDeValores } from '../../../dominio/conteos/conteo.js';
import {
  ConteoNoEsElUltimo,
  ConteoYaAjustado,
  MesDelConteoCerrado,
  MovimientosDespuesDelConteo,
  QuienContoNoAjusta,
} from '../../../dominio/conteos/errores-de-conteos.js';
import {
  exigirSaldoInicialPosible,
  partesDelAjuste,
  type ExplicacionDeLaDiferencia,
  type ParteDelAjuste,
} from '../../../dominio/conteos/reglas-de-ajuste.js';
import { AutoaprobacionNoPermitida } from '../../../dominio/errores-de-autorizaciones.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

const REGLA_DEL_AJUSTE = {
  permiso: 'cuentas-por-cobrar.ajustes-de-conteo.crear',
  soloOtraPersona: false,
  esAnulacion: false,
};

/** Solo el último conteo, sin ajustar todavía, de un mes abierto y con el saldo como quedó al contar. */
async function exigirConteoAjustable(
  { conteos, ajustes, periodos, reloj, dinero }: DependenciasDeConteos,
  operador: Operador,
  { id, fecha, esperadoCentavos }: ConteoDeValores,
): Promise<void> {
  if ((await conteos.ultimoId()) !== id) throw new ConteoNoEsElUltimo();
  if ((await ajustes.deLosConteos([id])).length > 0) throw new ConteoYaAjustado();
  if (!(await periodos.estadoDe(operador, fecha)).abierta) throw new MesDelConteoCerrado();
  for (const dia of [fecha, await reloj.hoy(operador)]) {
    if ((await dinero.saldosAl(dia)).efectivoCentavos !== esperadoCentavos) throw new MovimientosDespuesDelConteo();
  }
}

/**
 * Quien contó no ajusta mientras otra persona pueda hacerlo. El dinero sin caja no es de ninguna caja: basta trabajar en
 * la empresa y tener el permiso, como en la caja directa.
 */
async function exigirOtraPersona(
  { autorizantes }: DependenciasDeConteos,
  operador: Operador,
  { registradoPorId }: ConteoDeValores,
): Promise<void> {
  if (registradoPorId !== operador.usuarioId) return;
  const caja = { id: '', clase: 'directa' as const };
  try {
    await autorizantes.exigirQueSePuedaAutoaprobar({ operador, caja, regla: REGLA_DEL_AJUSTE });
  } catch (error) {
    throw error instanceof AutoaprobacionNoPermitida ? new QuienContoNoAjusta() : error;
  }
}

async function exigirSaldoInicial(
  { conteos, ajustes, periodos }: DependenciasDeConteos,
  operador: Operador,
  conteo: ConteoDeValores,
): Promise<void> {
  const fechaDelPrimerConteo = (await conteos.fechaDelPrimero())!;
  exigirSaldoInicialPosible(conteo.fecha, {
    ...(await ajustes.antecedentesDelSaldoInicial()),
    fechaDelPrimerConteo,
    mesDelPrimeroCerrado: !(await periodos.estadoDe(operador, fechaDelPrimerConteo)).abierta,
    esElPrimeroDeSuMes: await conteos.esElPrimeroDeSuMes(conteo),
  });
}

/** Un faltante no deja en negativo ningún día desde el conteo. */
async function exigirQueAlcance(
  { dinero, reloj }: DependenciasDeConteos,
  operador: Operador,
  { fecha, partes }: { fecha: string; partes: ParteDelAjuste[] },
): Promise<void> {
  const faltante = partes.find((parte) => parte.tipo === 'faltante');
  if (!faltante) return;
  const menor = await dinero.menorSaldo(fecha, await reloj.hoy(operador));
  if (faltante.montoCentavos > menor) throw new MovimientosDespuesDelConteo();
}

export interface AjustePorRevisar {
  conteo: ConteoDeValores;
  explicacion: ExplicacionDeLaDiferencia;
}

/** Todo lo que se revisa contra la base, con el candado del dinero puesto. @returns las filas del ajuste. */
export async function revisarElAjuste(
  dependencias: DependenciasDeConteos,
  operador: Operador,
  { conteo, explicacion }: AjustePorRevisar,
): Promise<ParteDelAjuste[]> {
  await exigirConteoAjustable(dependencias, operador, conteo);
  await exigirOtraPersona(dependencias, operador, conteo);
  const partes = partesDelAjuste(conteo, explicacion);
  if (explicacion.tipo === 'saldo_inicial') await exigirSaldoInicial(dependencias, operador, conteo);
  await exigirQueAlcance(dependencias, operador, { fecha: conteo.fecha, partes });
  return partes;
}
