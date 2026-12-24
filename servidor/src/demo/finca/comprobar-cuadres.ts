/** Bancos, por pagar, por cobrar, el efectivo guardado, el inventario, la numeración y el 5 % de cada mes. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar, type Diferencias } from '../comparar.js';
import { comprobarNumeracion, saldosPorDia } from '../cuadres.js';
import * as leer from '../lecturas.js';
import { COBROS_DE_MAIZ, INSUMOS_DE_TABACO, INSUMOS_DE_TABACO_PAGADOS } from './datos.js';
import { ventasDeLaFinca } from './historia.js';
import { impuestosPorPagar } from './mercado.js';
import type { PlanDeLaFinca } from './plan.js';
import { cortesDe, ventaDeUnCorte } from './ventas-plan.js';

/** Lo que el representante pidió que el banco nunca baje, en centavos. */
const PISO_DEL_BANCO = 1_500_000;

async function comprobarBancos(duena: ClienteDeDemo, d: Diferencias): Promise<void> {
  const filas = await leer.movimientos(duena);
  const saldos = saldosPorDia(filas);
  const cuentas = await duena.get<{ saldo: string }[]>('/api/bancos/cuentas-bancarias');
  d.monto('entradas menos salidas contra el saldo de Bancos', saldos.at(-1) ?? 0, sumar(cuentas.map((c) => c.saldo)));
  d.exigir('el banco baja de 15,000.00 en alguna fecha', Math.min(...saldos.slice(1)) >= PISO_DEL_BANCO);
  const { filas: depositos } = await duena.get<{ filas: { movimientoId: string; montoDepositado: string }[] }>(
    '/api/cuentas-por-cobrar/depositos-de-efectivo?limite=100',
  );
  const sinMovimiento = depositos.filter(
    (dep) =>
      aCentavos(filas.find(({ id }) => id === dep.movimientoId)?.monto ?? '0') !== aCentavos(dep.montoDepositado),
  );
  d.exigir('hay depósitos sin su movimiento en Bancos', depositos.length > 0 && sinMovimiento.length === 0);
}

async function comprobarImpuesto(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const pagos = (await leer.movimientos(duena)).filter((m) => m.conceptoNombre === 'IVA de pequeño contribuyente');
  for (const { fecha, monto } of impuestosPorPagar(plan, ventasDeLaFinca(plan))) {
    const pagado = sumar(pagos.filter((pago) => pago.fecha === fecha).map((pago) => pago.monto));
    d.monto(`5 % pagado el ${fecha}`, pagado, monto);
  }
}

async function comprobarVentas(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const ventas = ventasDeLaFinca(plan);
  const { secciones } = await leer.reporteDeVentas(duena, `ventas-por-producto?desde=${plan.inicio}&hasta=${plan.dia}`);
  const filas = (secciones[0]?.filas ?? []) as { ingreso: string }[];
  const esperado = ventas.reduce((suma, { total }) => suma + total, 0);
  d.monto('ventas', sumar(filas.map(({ ingreso }) => ingreso)), esperado);
  const cobrado = COBROS_DE_MAIZ.filter(({ fecha }) => plan.diaDe(fecha) <= plan.dia);
  const alCredito = ventas.filter(({ condicion }) => condicion === 'credito');
  const porCobrar =
    alCredito.reduce((suma, { total }) => suma + total, 0) - cobrado.reduce((suma, { monto }) => suma + monto, 0);
  const { antiguedad, porCliente } = await leer.porCobrar(duena, plan.dia);
  d.monto('por cobrar contra ventas al crédito menos cobros', sumar(antiguedad), porCobrar);
  d.monto('antigüedad contra saldos por cliente', sumar(antiguedad), sumar(porCliente));
  // El efectivo del último corte es el único que no se ha depositado.
  const ultimo = cortesDe(plan).map(ventaDeUnCorte).at(-1)!.total;
  const contado = await leer.contadoDelPeriodo(duena, plan.inicio, plan.dia);
  d.monto('efectivo sin depositar', aCentavos(contado.porDepositar), ultimo);
}

async function comprobarPorPagar(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const documentos = await leer.documentosPorPagar(duena);
  const pagos = await duena.get<{ elementos: { monto: string; estado: string }[] }>(
    '/api/cuentas-por-pagar/pagos?limite=200',
  );
  const pagado = sumar(pagos.elementos.filter((p) => p.estado === 'vigente').map((p) => p.monto));
  const debido = sumar(documentos.map((doc) => doc.saldoAlInicio ?? doc.total));
  const porPagar = aCentavos(await leer.porPagar(duena, plan.dia));
  d.monto('por pagar contra documentos menos pagos', porPagar, debido - pagado);
  const tabaco = INSUMOS_DE_TABACO.reduce((suma, [, cantidad, precio]) => suma + cantidad * precio, 0);
  d.monto('por pagar de los insumos del tabaco', porPagar, tabaco - INSUMOS_DE_TABACO_PAGADOS);
}

async function comprobarInventario(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const cuadre = await duena.get<{ filas: unknown[] }>('/api/inventarios/reportes/cuadre-del-kardex');
  d.exigir('el cuadre del kardex tiene diferencias', cuadre.filas.length === 0);
  const filas = await leer.existencias(duena, plan.dia);
  const conExistencia = filas.filter((fila) => !fila.esTotal && Number(fila.celdas.cantidad ?? '0') !== 0);
  d.exigir(`queda existencia de ${conExistencia[0]?.celdas.articulo}`, conExistencia.length === 0);
  const { lineas } = await duena.get<{ lineas: unknown[] }>('/api/cuentas-por-cobrar/por-descargar');
  d.exigir('hay producto por descargar', lineas.length === 0);
}

export async function comprobarCuadresDeLaFinca(
  duena: ClienteDeDemo,
  plan: PlanDeLaFinca,
  d: Diferencias,
): Promise<void> {
  await comprobarBancos(duena, d);
  await comprobarImpuesto(duena, plan, d);
  await comprobarVentas(duena, plan, d);
  await comprobarPorPagar(duena, plan, d);
  await comprobarInventario(duena, plan, d);
  await comprobarNumeracion(duena, d);
}
