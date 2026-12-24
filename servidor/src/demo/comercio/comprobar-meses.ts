/** Las cuatro columnas del punto 7, mes por mes, contra lo que muestra la aplicación al último día de cada una. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import type { ClienteDeDemo } from '../cliente.js';
import { cifrasDelComercio, type CifrasDelMes } from './cifras.js';
import { sumar, type Diferencias } from '../comparar.js';
import { EGRESOS_DEL_MES, SERVICIOS_AL_MES, TOPE_DEL_COBRO_DIRECTO } from './datos.js';
import * as leer from '../lecturas.js';
import type { MesDelComercio, PlanDelComercio } from './plan.js';

interface MesPorComprobar {
  mes: MesDelComercio;
  cifras: CifrasDelMes;
  desde: string;
  hasta: string;
}

/** El último día del mes `AAAA-MM`. */
const finDe = (mes: string): string => {
  const siguiente = sumarDias(`${mes}-28`, 4).slice(0, 7);
  return sumarDias(`${siguiente}-01`, -1);
};

async function comprobarVentas(dueno: ClienteDeDemo, datos: MesPorComprobar, d: Diferencias): Promise<void> {
  const { desde, hasta, cifras, mes } = datos;
  const contado = await leer.contadoDelPeriodo(dueno, desde, hasta);
  const ventas = await leer.reporteDeVentas(dueno, `ventas-del-periodo?desde=${desde}&hasta=${hasta}`);
  const vendido = aCentavos(ventas.totales.find(({ clave }) => clave === 'vendido')!.valor);
  d.monto(`venta de contado de ${mes.mes}`, sumar(contado.ventas), cifras.contado);
  d.monto(`venta al crédito de ${mes.mes}`, vendido - sumar(contado.ventas), cifras.credito);
  const mayor = Math.max(...contado.ventas.map(aCentavos));
  d.exigir(`una venta de contado de ${mes.mes} pasa de 5,000.00`, mayor <= TOPE_DEL_COBRO_DIRECTO);
  const saldo = sumar(await leer.saldoEnLibros(dueno, hasta));
  d.monto(`banco más dinero guardado al ${hasta}`, saldo + aCentavos(contado.porDepositar), cifras.bancoMasGuardado);
}

async function comprobarSaldos(dueno: ClienteDeDemo, datos: MesPorComprobar, d: Diferencias): Promise<void> {
  const { hasta, cifras } = datos;
  const cobrar = await leer.porCobrar(dueno, hasta);
  d.monto(`por cobrar al ${hasta}`, sumar(cobrar.antiguedad), cifras.porCobrar);
  d.monto(`antigüedad contra saldos por cliente al ${hasta}`, sumar(cobrar.antiguedad), sumar(cobrar.porCliente));
  d.monto(`por pagar al ${hasta}`, aCentavos(await leer.porPagar(dueno, hasta)), cifras.porPagar);
  const filas = await leer.existencias(dueno, hasta);
  const total = filas.find(({ celdas }) => celdas.articulo === 'Total general');
  d.monto(`existencia al ${hasta}`, aCentavos(total?.celdas.valor ?? '0'), cifras.existencia);
}

async function comprobarCompraYServicios(dueno: ClienteDeDemo, datos: MesPorComprobar, d: Diferencias) {
  const { mes, cifras } = datos;
  const compras = (await leer.documentosPorPagar(dueno)).filter(
    (doc) =>
      doc.proveedorNombre.startsWith('Distribuidora') &&
      doc.origen === 'libro_de_compras' &&
      doc.fechaEmision.startsWith(mes.mes),
  );
  d.monto(`compra de ${mes.mes}`, sumar(compras.map(({ total }) => total)), cifras.compra);
  const { elementos } = await dueno.get<{ elementos: { total: string }[] }>(
    `/api/libro-de-ventas/documentos?periodo=${mes.mes}-01`,
  );
  const esperado = SERVICIOS_AL_MES.reduce<number>((suma, total) => suma + total, 0);
  d.monto(`facturas de servicio de ${mes.mes}`, sumar(elementos.map(({ total }) => total)), esperado);
}

/** Sueldos, cuotas y aguinaldo salen de Bancos una vez cada uno; el aguinaldo, solo el cuarto mes. */
function comprobarEgresos(filas: leer.Movimiento[], { mes }: MesPorComprobar, d: Diferencias): void {
  const salio = (concepto: string) =>
    sumar(filas.filter((m) => m.conceptoNombre === concepto && m.fecha.startsWith(mes.mes)).map((m) => m.monto));
  d.monto(`sueldos de ${mes.mes}`, salio('Sueldos'), EGRESOS_DEL_MES.sueldos);
  d.monto(`cuotas de ${mes.mes}`, salio('Cuotas de IGSS, IRTRA e INTECAP'), EGRESOS_DEL_MES.cuotas);
  const aguinaldo = mes.posicion === 3 ? EGRESOS_DEL_MES.aguinaldo : 0;
  d.monto(`aguinaldo de ${mes.mes}`, salio('Aguinaldo'), aguinaldo);
}

export async function comprobarMeses(dueno: ClienteDeDemo, plan: PlanDelComercio, d: Diferencias): Promise<void> {
  const cifras = cifrasDelComercio();
  const filas = await leer.movimientos(dueno);
  for (const mes of plan.meses) {
    const datos = { mes, cifras: cifras[mes.posicion]!, desde: `${mes.mes}-01`, hasta: finDe(mes.mes) };
    await comprobarVentas(dueno, datos, d);
    await comprobarSaldos(dueno, datos, d);
    await comprobarCompraYServicios(dueno, datos, d);
    comprobarEgresos(filas, datos, d);
  }
}
