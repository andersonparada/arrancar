/** La empresa A: mes por mes contra la tabla del punto 8, y lo que queda para el guion. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { sumar } from '../comparar.js';
import { codigoDe } from './nomenclatura.js';
import { bancoDeAAlCierre, bancoDeAHoy, gastoDeAguinaldo, GASTOS_DE_A, SALDOS_DE_A } from './cifras.js';
import { aguinaldoDe } from './aguinaldo.js';
import { comprobarCierres, comprobarNomina } from './comprobar-cierres.js';
import { comprobarBanco } from './comprobar-comunes.js';
import {
  comprobarFinDeMes,
  comprobarHechos,
  comprobarSinNoCorriente,
  patrimonioAl,
  type Control,
  type SaldosEsperados,
} from './comprobar-contabilidad.js';
import { comprobarBandeja, comprobarLibrosDeA } from './comprobar-libros.js';
import { balanceAl } from './lecturas.js';
import type { MesDeLaOficina, PlanDeLaOficina } from './plan.js';

const PRESTACIONES = ['Aguinaldo', 'Bono 14', 'Vacaciones', 'Indemnización'];

/** El aguinaldo se aprueba con fecha de noviembre y se paga en diciembre: en noviembre queda por pagar. */
function sueldosPorPagar(plan: PlanDeLaOficina, { mes }: MesDeLaOficina): number {
  const aguinaldo = aguinaldoDe(plan);
  return aguinaldo?.mes === mes ? aguinaldo.montos.reduce((suma, monto) => suma + monto, 0) : 0;
}

function saldosDelMes(plan: PlanDeLaOficina, mes: MesDeLaOficina): SaldosEsperados {
  return [
    ['Bancos', bancoDeAAlCierre(plan, mes)],
    ['Clientes', SALDOS_DE_A.clientes],
    ['Proveedores', SALDOS_DE_A.proveedores],
    ['Retenciones de ISR por pagar', SALDOS_DE_A.retenciones],
    ['IVA crédito fiscal', 0],
    ['IVA débito fiscal', 0],
    ['IVA por pagar', SALDOS_DE_A.ivaPorPagar],
    ['ISR por pagar', SALDOS_DE_A.isrPorPagar],
    ['Sueldos por pagar', sueldosPorPagar(plan, mes)],
    ['Cuotas del IGSS por pagar', SALDOS_DE_A.cuotas],
    ['Puente de apertura', 0],
    ['Ventas', SALDOS_DE_A.ventasDelMes * (mes.posicion + 1)],
  ];
}

interface Auxiliar {
  terceros: { nombre: string; debe: string; saldoFinal: string }[];
  sinTercero: { saldoFinal: string } | null;
  saldoDelMayor: string;
}

/** Lo que no trae cliente es lo cobrado: con lo de cada cliente da el saldo del mayor. */
function comprobarSinTercero({ diferencias }: Control, auxiliar: Auxiliar, facturado: number): void {
  const sinTercero = aCentavos(auxiliar.sinTercero?.saldoFinal ?? '0');
  const porCliente = sumar(auxiliar.terceros.map(({ saldoFinal }) => saldoFinal));
  const mayor = aCentavos(auxiliar.saldoDelMayor);
  diferencias.monto('Clientes en el mayor según el auxiliar', mayor, SALDOS_DE_A.clientes);
  diferencias.monto('lo de Clientes sin tercero', sinTercero, SALDOS_DE_A.clientes - facturado);
  diferencias.monto('clientes más lo sin tercero contra el mayor', porCliente + sinTercero, mayor);
}

/**
 * Lo cargado a cada cliente es lo que se le facturó. Lo cobrado no se puede ver por cliente: la nota de Bancos no dice
 * de quién es, así que el abono llega al mayor sin tercero.
 */
async function comprobarClientes(control: Control, plan: PlanDeLaOficina): Promise<void> {
  const { cliente, diferencias } = control;
  const cuentas = await cliente.get<{ id: string; codigo: string }[]>('/api/contabilidad/cuentas');
  const cuentaId = cuentas.find(({ codigo }) => codigo === codigoDe('Clientes'))!.id;
  const { desde } = plan.meses[0]!;
  const { hasta } = plan.meses[plan.meses.length - 1]!;
  const auxiliar = await cliente.get<Auxiliar>(
    `/api/contabilidad/reportes/auxiliar-por-tercero?desde=${desde}&hasta=${hasta}&cuentaId=${cuentaId}`,
  );
  const facturado = auxiliar.terceros.map(({ debe }) => aCentavos(debe)).sort((a, b) => b - a);
  const esperado = [2_800_000, 1_680_000].map((porMes) => porMes * plan.meses.length);
  for (const [i, monto] of esperado.entries()) {
    diferencias.monto(`lo facturado al cliente ${i + 1} en el mayor`, facturado[i] ?? 0, monto);
  }
  const total = esperado.reduce((suma, monto) => suma + monto, 0);
  comprobarSinTercero(control, auxiliar, total);
}

async function comprobarPatrimonio(control: Control, plan: PlanDeLaOficina): Promise<void> {
  const { hasta } = plan.meses[plan.meses.length - 1]!;
  const balance = await comprobarFinDeMes(control, hasta, []);
  const prestaciones = PRESTACIONES.reduce((suma, cuenta) => suma + balance.saldo(cuenta), 0);
  const patrimonio = (await patrimonioAl(control, hasta)) + prestaciones;
  const que = 'patrimonio antes de las provisiones laborales';
  control.diferencias.monto(que, patrimonio, SALDOS_DE_A.patrimonioAntesDeProvisiones);
  await comprobarSinNoCorriente(control, hasta);
}

/** Cada cuenta de gasto por separado: así un cargo a la cuenta equivocada no se esconde en el resultado. */
async function comprobarGastos({ cliente, diferencias }: Control, plan: PlanDeLaOficina): Promise<void> {
  const { hasta } = plan.meses[plan.meses.length - 1]!;
  const balance = await balanceAl(cliente, hasta);
  for (const [cuenta, monto] of [...GASTOS_DE_A, ['Aguinaldo', gastoDeAguinaldo(plan)] as const]) {
    diferencias.monto(`gasto de ${cuenta} al ${hasta}`, balance.saldo(cuenta), monto);
  }
}

export async function comprobarA(control: Control, plan: PlanDeLaOficina): Promise<void> {
  const debe = { dia: plan.dia, banco: bancoDeAHoy(plan), porPagar: SALDOS_DE_A.proveedores };
  await comprobarBanco(control, debe);
  for (const mes of plan.meses) {
    await comprobarFinDeMes(control, mes.hasta, saldosDelMes(plan, mes));
    await comprobarLibrosDeA(control, mes);
  }
  await comprobarClientes(control, plan);
  await comprobarPatrimonio(control, plan);
  await comprobarGastos(control, plan);
  await comprobarNomina(control, plan);
  await comprobarHechos(control);
  await comprobarCierres(control, plan);
  await comprobarBandeja(control);
}
