/**
 * Lo que debe verse en Bancos, concepto por concepto y día por día, sacado de las tablas de la finca y, para la
 * planilla, de sus recibos. No lee movimientos: así un pago repetido, omitido o con otro monto se nota. Puro.
 */
import type { Diferencias } from '../comparar.js';
import { sumar } from '../comparar.js';
import { efectoEnCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { Movimiento } from '../lecturas.js';
import { cuotasPorMes, netosPorQuincena, prestaciones } from './cifras-de-temporada.js';
import { comprasDeLaFinca, totalDe } from './compras-de-la-finca.js';
import { APERTURA_DE_BANCO, COBROS_DE_MAIZ } from './datos.js';
import { ventasDeLaFinca } from './historia.js';
import { depositoDe, impuestosPorPagar } from './mercado.js';
import type { PlanDeLaFinca } from './plan.js';
import { fechasDeCuotas } from './planillas.js';
import { cortesDe } from './ventas-plan.js';

/** Lo que el representante pidió que el banco nunca baje, en centavos. */
export const PISO_DEL_BANCO = 1_500_000;

/** El concepto de la nota con la que Planilla paga la declaración del IGSS. */
export const CUOTAS_DE_LA_DECLARACION = 'Pago de cuotas de IGSS, IRTRA e INTECAP';

export interface MovimientoEsperado {
  concepto: string;
  fecha: string;
  /** En centavos: positivo entra, negativo sale. */
  monto: number;
}

/** Una semana de Planilla ya pagada, según sus recibos. */
export interface SemanaPagada {
  fechaDePago: string;
  /** `AAAA-MM` de seguridad social. */
  mes: string;
  neto: number;
  /** Cuota laboral más patronal. */
  cuotas: number;
}

const sale = (concepto: string, fecha: string, monto: number): MovimientoEsperado => ({
  ...{ concepto, fecha, monto: -monto },
});

function aProveedores(plan: PlanDeLaFinca): MovimientoEsperado[] {
  return comprasDeLaFinca().map((compra) => {
    const { fecha, monto } = compra.pagoAparte ?? { fecha: compra.fecha, monto: totalDe(compra) };
    return sale('Pago a proveedores', plan.diaDe(fecha), monto);
  });
}

function deTemporada(plan: PlanDeLaFinca): MovimientoEsperado[] {
  const de = (concepto: string, pagos: { fecha: string; monto: number }[]) =>
    pagos.map(({ fecha, monto }) => sale(concepto, plan.diaDe(fecha), monto));
  return [
    ...de('Jornales de campo', netosPorQuincena()),
    ...de('Cuotas del IGSS', cuotasPorMes()),
    ...de('Prestaciones de la cuadrilla', prestaciones()),
  ];
}

/** El efectivo de contado, menos el del último corte, que sigue guardado; y las dos transferencias del maíz. */
function deLasVentas(plan: PlanDeLaFinca): MovimientoEsperado[] {
  const guardado = cortesDe(plan).at(-1)?.fecha;
  const depositos = ventasDeLaFinca(plan)
    .filter(({ condicion, codigo, fecha }) => condicion === 'contado' && !(codigo === 'PAP' && fecha === guardado))
    .map(({ fecha, total }) => ({ concepto: 'Depósito de efectivo cobrado', fecha: depositoDe(fecha), monto: total }));
  const cobros = COBROS_DE_MAIZ.map(({ fecha, monto }) => ({
    ...{ concepto: 'Cobros a clientes', fecha: plan.diaDe(fecha), monto },
  }));
  return [...depositos, ...cobros];
}

/** Todo lo que no es de la planilla semanal, hasta el día de la demo. */
export function movimientosDeLasTablas(plan: PlanDeLaFinca): MovimientoEsperado[] {
  const apertura = { concepto: 'Saldo inicial', fecha: plan.correr('2026-05-31'), monto: APERTURA_DE_BANCO };
  const impuestos = impuestosPorPagar(plan, ventasDeLaFinca(plan));
  return [
    apertura,
    ...aProveedores(plan),
    ...deTemporada(plan),
    ...deLasVentas(plan),
    ...impuestos.map(({ fecha, monto }) => sale('IVA de pequeño contribuyente', fecha, monto)),
  ].filter(({ fecha }) => fecha <= plan.dia);
}

/** Lo retirado para cada semana pagada y las cuotas de cada mes que ya vencieron. */
export function movimientosDePlanilla(plan: PlanDeLaFinca, semanas: SemanaPagada[]): MovimientoEsperado[] {
  const retiros = semanas.map(({ fechaDePago, neto }) => sale('Pago de planilla', fechaDePago, neto));
  const cuotas = fechasDeCuotas(plan).map(({ mes, fecha }) => {
    const delMes = semanas.filter((semana) => semana.mes === mes);
    return sale(
      CUOTAS_DE_LA_DECLARACION,
      fecha,
      delMes.reduce((suma, semana) => suma + semana.cuotas, 0),
    );
  });
  return [...retiros, ...cuotas.filter(({ monto }) => monto !== 0)];
}

/** El saldo al cierre de cada día con movimientos, del primero al último. */
export function saldosEsperados(movimientos: MovimientoEsperado[]): { fecha: string; saldo: number }[] {
  const porFecha = new Map<string, number>();
  for (const { fecha, monto } of movimientos) porFecha.set(fecha, (porFecha.get(fecha) ?? 0) + monto);
  let saldo = 0;
  return [...porFecha]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, efecto]) => ({ fecha, saldo: (saldo += efecto) }));
}

function porConceptoYFecha(movimientos: MovimientoEsperado[]): Map<string, number> {
  const sumas = new Map<string, number>();
  for (const { concepto, fecha, monto } of movimientos) {
    const clave = `${concepto} del ${fecha}`;
    sumas.set(clave, (sumas.get(clave) ?? 0) + monto);
  }
  return sumas;
}

export interface LoQueHayEnElBanco {
  filas: Movimiento[];
  /** El de cada cuenta. */
  saldos: string[];
}

export function compararBanco(hay: LoQueHayEnElBanco, esperados: MovimientoEsperado[], d: Diferencias): void {
  const obtenido = porConceptoYFecha(
    hay.filas.map(({ conceptoNombre, fecha, tipo, monto }) => ({
      ...{ concepto: conceptoNombre, fecha, monto: efectoEnCentavos(tipo, monto) },
    })),
  );
  const esperado = porConceptoYFecha(esperados);
  for (const clave of [...new Set([...esperado.keys(), ...obtenido.keys()])].sort()) {
    d.monto(`en el banco, ${clave}`, obtenido.get(clave) ?? 0, esperado.get(clave) ?? 0);
  }
  d.monto('saldo del banco', sumar(hay.saldos), saldosEsperados(esperados).at(-1)?.saldo ?? 0);
}
