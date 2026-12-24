/** Los cuadres que no dependen del mes: Bancos, por pagar, por cobrar, inventario, numeración y lo que no debe haber. */
import { aCentavos, efectoEnCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { cifrasDelComercio, margenesPorProducto } from './cifras.js';
import { sumar, type Diferencias } from './comparar.js';
import { ARTICULOS, EGRESOS_DEL_MES } from './datos.js';
import * as leer from './lecturas.js';
import type { PlanDelComercio } from './plan.js';

const CONCEPTOS_ESPERADOS = [
  'Saldo inicial',
  'Pago a proveedores',
  'Cobros a clientes',
  'Depósito de efectivo cobrado',
  'Sueldos',
  'Cuotas de IGSS, IRTRA e INTECAP',
  'Aguinaldo',
];

/** El saldo al cierre de cada día, del primero al último. */
function saldosPorDia(filas: leer.Movimiento[]): number[] {
  const porFecha = new Map<string, number>();
  for (const { fecha, tipo, monto } of filas) {
    porFecha.set(fecha, (porFecha.get(fecha) ?? 0) + efectoEnCentavos(tipo, monto));
  }
  let saldo = 0;
  return [...porFecha].sort(([a], [b]) => a.localeCompare(b)).map(([, efecto]) => (saldo += efecto));
}

async function comprobarBancos(dueno: ClienteDeDemo, d: Diferencias): Promise<void> {
  const filas = await leer.movimientos(dueno);
  const saldos = saldosPorDia(filas);
  const cuentas = await dueno.get<{ saldo: string }[]>('/api/bancos/cuentas-bancarias');
  d.monto('entradas menos salidas contra el saldo de Bancos', saldos.at(-1) ?? 0, sumar(cuentas.map((c) => c.saldo)));
  d.exigir('el banco queda en negativo en alguna fecha', Math.min(...saldos) >= 0);
  const extranos = filas.filter(({ conceptoNombre }) => !CONCEPTOS_ESPERADOS.includes(conceptoNombre));
  d.exigir(`hay pagos que no son de la demo (${extranos[0]?.conceptoNombre})`, extranos.length === 0);
  const { filas: depositos } = await dueno.get<{ filas: { movimientoId: string; montoDepositado: string }[] }>(
    '/api/cuentas-por-cobrar/depositos-de-efectivo?limite=100',
  );
  const sinMovimiento = depositos.filter(
    (dep) =>
      aCentavos(filas.find(({ id }) => id === dep.movimientoId)?.monto ?? '0') !== aCentavos(dep.montoDepositado),
  );
  d.exigir('hay depósitos sin su movimiento en Bancos', depositos.length > 0 && sinMovimiento.length === 0);
}

async function comprobarPagarYCobrar(dueno: ClienteDeDemo, plan: PlanDelComercio, d: Diferencias): Promise<void> {
  const documentos = await leer.documentosPorPagar(dueno);
  const pagos = await dueno.get<{ elementos: { monto: string; estado: string }[] }>(
    '/api/cuentas-por-pagar/pagos?limite=200',
  );
  const pagado = sumar(pagos.elementos.filter((p) => p.estado === 'vigente').map((p) => p.monto));
  const debido = sumar(documentos.map((doc) => doc.saldoAlInicio ?? doc.total));
  d.monto('por pagar contra documentos menos pagos', aCentavos(await leer.porPagar(dueno, plan.dia)), debido - pagado);
  d.exigir('hay retenciones propuestas a un proveedor', sumar(documentos.map((doc) => doc.retenciones)) === 0);
  const cartera = await dueno.get<{ elementos: { total: string; clase: string }[] }>(
    '/api/cuentas-por-cobrar/documentos?limite=200',
  );
  const cobros = await dueno.get<{ filas: { monto: string; estado: string }[] }>(
    '/api/cuentas-por-cobrar/cobros?limite=200',
  );
  const cobrado = sumar(cobros.filas.filter((c) => c.estado === 'vigente').map((c) => c.monto));
  const cargado = sumar(cartera.elementos.filter((doc) => doc.clase === 'cargo').map((doc) => doc.total));
  const hoy = sumar((await leer.porCobrar(dueno, plan.dia)).antiguedad);
  d.monto('por cobrar contra cargos menos cobros', hoy, cargado - cobrado);
}

async function comprobarInventario(dueno: ClienteDeDemo, plan: PlanDelComercio, d: Diferencias): Promise<void> {
  const cuadre = await dueno.get<{ filas: unknown[] }>('/api/inventarios/reportes/cuadre-del-kardex');
  d.exigir('el cuadre del kardex tiene diferencias', cuadre.filas.length === 0);
  const filas = await leer.existencias(dueno, plan.dia);
  for (const { codigo, nombre, unidadesAlMes } of ARTICULOS) {
    const cantidad = filas.find((fila) => fila.celdas.codigo === codigo)?.celdas.cantidad ?? '0';
    d.exigir(`la existencia de ${nombre} es ${cantidad} y no ${unidadesAlMes}`, Number(cantidad) === unidadesAlMes);
  }
  const { lineas } = await dueno.get<{ lineas: unknown[] }>('/api/cuentas-por-cobrar/por-descargar');
  d.exigir('hay mercadería por descargar', lineas.length === 0);
}

async function comprobarNumeracion(dueno: ClienteDeDemo, d: Diferencias): Promise<void> {
  const { totales, secciones } = await leer.reporteDeVentas(dueno, 'continuidad-de-numeracion');
  const faltantes = totales.find(({ clave }) => clave === 'faltantes')?.valor;
  d.exigir('faltan números en la numeración', Number(faltantes) === 0);
  const porRevisar = secciones.find(({ clave }) => clave === 'por-revisar')?.filas ?? [];
  d.exigir('hay documentos por revisar en la numeración', porRevisar.length === 0);
}

async function comprobarMargenes(dueno: ClienteDeDemo, plan: PlanDelComercio, d: Diferencias): Promise<void> {
  const desde = `${plan.fechaDeInicio}`;
  const { secciones } = await leer.reporteDeVentas(dueno, `ventas-por-producto?desde=${desde}&hasta=${plan.dia}`);
  for (const [nombre, { cobrado, sinIva, costo }] of margenesPorProducto(plan)) {
    const fila = secciones[0]?.filas.find((una) => una['producto'] === nombre) as Record<string, string> | undefined;
    d.monto(`cobrado de ${nombre}`, aCentavos(fila?.['ingreso'] ?? '0'), cobrado);
    d.monto(`margen de ${nombre}`, aCentavos(fila?.['margen'] ?? '0'), sinIva - costo);
  }
}

/** Con el día de enero, el IGSS de diciembre ya salió. */
async function comprobarElFinal(dueno: ClienteDeDemo, plan: PlanDelComercio, d: Diferencias): Promise<void> {
  const contado = await leer.contadoDelPeriodo(dueno, plan.fechaDeInicio, plan.dia);
  const pagadas = plan.cuotasDeEnero ? EGRESOS_DEL_MES.cuotas : 0;
  const tiene = sumar(await leer.saldoEnLibros(dueno, plan.dia)) + aCentavos(contado.porDepositar);
  d.monto('banco más dinero guardado hoy', tiene, cifrasDelComercio()[3]!.bancoMasGuardado - pagadas);
}

export async function comprobarCuadres(dueno: ClienteDeDemo, plan: PlanDelComercio, d: Diferencias): Promise<void> {
  await comprobarBancos(dueno, d);
  await comprobarPagarYCobrar(dueno, plan, d);
  await comprobarInventario(dueno, plan, d);
  await comprobarNumeracion(dueno, d);
  await comprobarMargenes(dueno, plan, d);
  await comprobarElFinal(dueno, plan, d);
}
