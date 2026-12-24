/** El banco: contra lo que las tablas y los recibos dicen que debió entrar y salir, sin bajar del piso. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import type { Diferencias } from '../comparar.js';
import { saldosPorDia } from '../cuadres.js';
import * as leer from '../lecturas.js';
import {
  compararBanco,
  movimientosDeLasTablas,
  movimientosDePlanilla,
  PISO_DEL_BANCO,
  type SemanaPagada,
} from './banco-esperado.js';
import { semanasCargadas } from './comprobar-planillas.js';
import { cuotasDe } from './planillas.js';
import type { PlanDeLaFinca } from './plan.js';

async function semanasPagadas(duena: ClienteDeDemo): Promise<SemanaPagada[]> {
  const semanas = await semanasCargadas(duena);
  return semanas
    .filter(({ estado }) => estado === 'pagada')
    .map(({ fechaDePago, mesDeSeguridadSocial, recibos }) => ({
      fechaDePago,
      mes: mesDeSeguridadSocial.slice(0, 7),
      neto: recibos.reduce((suma, { neto }) => suma + aCentavos(neto), 0),
      cuotas: cuotasDe(recibos),
    }));
}

async function comprobarDepositos(duena: ClienteDeDemo, filas: leer.Movimiento[], d: Diferencias): Promise<void> {
  const { filas: depositos } = await duena.get<{ filas: { movimientoId: string; montoDepositado: string }[] }>(
    '/api/cuentas-por-cobrar/depositos-de-efectivo?limite=100',
  );
  const sinMovimiento = depositos.filter(
    (dep) =>
      aCentavos(filas.find(({ id }) => id === dep.movimientoId)?.monto ?? '0') !== aCentavos(dep.montoDepositado),
  );
  d.exigir('hay depósitos sin su movimiento en Bancos', depositos.length > 0 && sinMovimiento.length === 0);
}

export async function comprobarBancos(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const filas = await leer.movimientos(duena);
  const cuentas = await duena.get<{ saldo: string }[]>('/api/bancos/cuentas-bancarias');
  const esperados = [...movimientosDeLasTablas(plan), ...movimientosDePlanilla(plan, await semanasPagadas(duena))];
  compararBanco({ filas, saldos: cuentas.map(({ saldo }) => saldo) }, esperados, d);
  const minimo = Math.min(...saldosPorDia(filas).slice(1));
  d.exigir('el banco baja de 15,000.00 en alguna fecha', minimo >= PISO_DEL_BANCO);
  await comprobarDepositos(duena, filas, d);
}
