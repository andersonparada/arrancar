/** La empresa A: mes por mes contra la tabla del punto 8, y lo que queda para el guion. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { bancoDeAAlCierre, bancoDeAHoy, gastoDeAguinaldo, GASTOS_DE_A, SALDOS_DE_A } from './cifras.js';
import { aguinaldoDe } from './aguinaldo.js';
import { comprobarCierres, comprobarNomina } from './comprobar-cierres.js';
import { comprobarClientes } from './comprobar-clientes.js';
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
import { comprobarPartidasDeVentas } from './comprobar-partidas-de-ventas.js';
import { balanceAl } from './lecturas.js';
import { EMPRESA_A } from './datos.js';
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

/** A cada cliente se le facturó lo de sus meses y debe solo el último. */
async function comprobarCadaCliente(control: Control, plan: PlanDeLaOficina): Promise<void> {
  const { terceros } = await comprobarClientes(control, plan, SALDOS_DE_A.clientes);
  const porDeber = [...terceros].sort((a, b) => aCentavos(b.debe) - aCentavos(a.debe));
  for (const [i, porMes] of [2_800_000, 1_680_000].entries()) {
    const cliente = porDeber[i];
    const que = `al cliente ${i + 1}`;
    control.diferencias.monto(`lo facturado ${que}`, aCentavos(cliente?.debe ?? '0'), porMes * plan.meses.length);
    control.diferencias.monto(`lo que debe ${que}`, aCentavos(cliente?.saldoFinal ?? '0'), porMes);
  }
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
  await comprobarPartidasDeVentas(control, plan, EMPRESA_A);
  await comprobarCadaCliente(control, plan);
  await comprobarPatrimonio(control, plan);
  await comprobarGastos(control, plan);
  await comprobarNomina(control, plan);
  await comprobarHechos(control);
  await comprobarCierres(control, plan);
  await comprobarBandeja(control);
}
