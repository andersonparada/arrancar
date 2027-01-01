/** B, con contabilidad y sin retenciones; C, solo libros y Bancos. */
import { BANCO_FINAL_DE_C, bancoDeBAlCierre, IMPUESTO_DE_C, SALDOS_DE_B } from './cifras.js';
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
import { comprobarImpuestoAPagar, retencionesDe } from './comprobar-libros.js';
import { comprobarPartidasDeVentas } from './comprobar-partidas-de-ventas.js';
import { EMPRESA_B } from './datos.js';
import { utilidadNeta } from './lecturas.js';
import type { MesDeLaOficina, PlanDeLaOficina } from './plan.js';

function saldosDelMes(mes: MesDeLaOficina): SaldosEsperados {
  return [
    ['Bancos', bancoDeBAlCierre(mes)],
    ['Clientes', SALDOS_DE_B.clientes],
    ['Proveedores', SALDOS_DE_B.proveedores],
    ['IVA crédito fiscal', 0],
    ['IVA débito fiscal', 0],
    ['IVA por pagar', SALDOS_DE_B.ivaPorPagar],
    ['ISR por pagar', mes.esUltimo ? SALDOS_DE_B.isrDelAnio : 0],
    ['Puente de apertura', 0],
    ['Ventas', SALDOS_DE_B.ventasDelMes * (mes.posicion + 1)],
  ];
}

async function comprobarResultadoDeB(control: Control, plan: PlanDeLaOficina): Promise<void> {
  const { hasta } = plan.meses[plan.meses.length - 1]!;
  const resultado = await utilidadNeta(control.cliente, plan.fechaDeInicio, hasta);
  control.diferencias.monto(`resultado al ${hasta}`, resultado, SALDOS_DE_B.resultado);
  control.diferencias.monto(`patrimonio al ${hasta}`, await patrimonioAl(control, hasta), SALDOS_DE_B.patrimonio);
}

export async function comprobarB(control: Control, plan: PlanDeLaOficina): Promise<void> {
  const ultimo = plan.meses[plan.meses.length - 1]!;
  const banco = bancoDeBAlCierre(ultimo);
  await comprobarBanco(control, { dia: plan.dia, banco, porPagar: SALDOS_DE_B.proveedores });
  for (const mes of plan.meses) {
    await comprobarFinDeMes(control, mes.hasta, saldosDelMes(mes));
    const retenido = await retencionesDe(control, mes.mes);
    control.diferencias.monto(`retenciones de ${mes.mes}`, retenido, 0);
    await comprobarImpuestoAPagar(control, mes.mes, SALDOS_DE_B.ivaPorPagar);
  }
  await comprobarPartidasDeVentas(control, plan, EMPRESA_B);
  await comprobarClientes(control, plan, SALDOS_DE_B.clientes);
  await comprobarResultadoDeB(control, plan);
  await comprobarSinNoCorriente(control, ultimo.hasta);
  await comprobarHechos(control);
}

export async function comprobarC(control: Control, plan: PlanDeLaOficina): Promise<void> {
  await comprobarBanco(control, { dia: plan.dia, banco: BANCO_FINAL_DE_C, porPagar: 0 });
  for (const { mes } of plan.meses) await comprobarImpuestoAPagar(control, mes, IMPUESTO_DE_C);
  // Sin contabilidad iniciada la ruta responde «no encontrado».
  const sinContabilidad = await control.cliente.get('/api/contabilidad/inicio').then(
    () => false,
    (error: unknown) => String(error).includes('404'),
  );
  control.diferencias.exigir('tiene contabilidad iniciada y no debía', sinContabilidad);
}
