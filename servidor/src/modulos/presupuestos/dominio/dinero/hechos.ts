/**
 * Lo que consume lo previsto: las compras del libro, las ventas y planillas, y el dinero que se movió sin documento
 * (vales, cheques y notas sueltos, anticipos). Lo que ya se cuenta por su documento no llega por dos lados.
 */
import type { DineroDirecto, HechoDeDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { DatosDelDinero } from './entrada.js';
import type { HechoQueConsume } from './previsto.js';

type Bancario = Extract<DineroDirecto, { conceptoBancarioId: string }>;

/** Lo de una venta que entra en el cálculo de los impuestos. */
export type VentaGravada = Pick<
  HechoDeDinero,
  'mes' | 'baseCentavos' | 'ivaCentavos' | 'totalCentavos' | 'exportacionCentavos'
>;

/** Una venta consume ingresos; una planilla, lo devengado y aparte su cuota patronal. */
function deUnHecho(hecho: HechoDeDinero): HechoQueConsume[] {
  const { id, registradoEn, mes, clase, corrigeId, consumeCentavos, patronalCentavos = 0 } = hecho;
  const base = { id, registradoEn, mes, centavos: consumeCentavos, documentoId: id, corrigeId };
  if (clase === 'venta') return [{ ...base, medidas: ['ingreso'] }];
  const devengado: HechoQueConsume = { ...base, medidas: ['planilla'] };
  return [devengado, { ...devengado, id: `${id}:patronal`, centavos: patronalCentavos, soloDelMes: true }];
}

/** Lo previsto va sin IVA: si todo lo que se vende lo paga, al anticipo se le quita para comparar base con base. */
function sinIva(centavos: number, { impuestos, rubros }: DatosDelDinero): number {
  const ingresos = rubros.filter((rubro) => rubro.mide === 'ingreso' && rubro.mueveDinero);
  const separaIva = impuestos?.regimen?.iva === 'general' && ingresos.length > 0 && ingresos.every((r) => r.pagaIva);
  return separaIva ? Math.round((centavos * 100) / (100 + impuestos!.tasas.iva)) : centavos;
}

/**
 * Un anticipo sin aplicar ya no está en lo previsto, pero su venta todavía paga impuestos: en el mes pactado de entrega
 * (o el actual, si ya pasó). Cuenta solo para los impuestos; el dinero ya está en el saldo de hoy.
 */
export function ventasPorAnticipos(datos: DatosDelDinero): VentaGravada[] {
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  const directos = datos.aportes.flatMap((aporte) => aporte.directos ?? []);
  return directos
    .filter((directo) => directo.clase === 'anticipo')
    .map(({ mes, centavos }) => {
      const baseCentavos = sinIva(centavos, datos);
      const ivaCentavos = centavos - baseCentavos;
      const enQueMes = mes > mesActual ? mes : mesActual;
      return { mes: enQueMes, baseCentavos, ivaCentavos, totalCentavos: centavos, exportacionCentavos: 0 };
    });
}

/**
 * Sin documento, un depósito es ingreso si Contabilidad lo lleva a una cuenta de ingresos; sin Contabilidad, solo si no
 * hay módulo de ventas que lo cuente y el concepto es de cobros a clientes.
 */
function esIngreso(cobro: Extract<Bancario, { clase: 'cobro_bancario' }>, datos: DatosDelDinero): boolean {
  const { contabilidad, conVentas } = datos;
  if (!contabilidad) return !conVentas && cobro.esCobroDeClientes;
  const cuentaId = contabilidad.cuentaDeConceptoBancario.get(cobro.conceptoBancarioId);
  return !!cuentaId && contabilidad.cuentasDeIngreso.has(cuentaId);
}

/** Un pago del banco solo se reconoce por la cuenta contable de su concepto. */
function delBanco(directo: Bancario & HechoQueConsume, datos: DatosDelDinero): HechoQueConsume[] {
  if (directo.clase === 'cobro_bancario') return esIngreso(directo, datos) ? [directo] : [];
  const cuentaId = datos.contabilidad?.cuentaDeConceptoBancario.get(directo.conceptoBancarioId);
  return cuentaId ? [{ ...directo, cuentaId }] : [];
}

function deDirecto(directo: DineroDirecto, datos: DatosDelDinero): HechoQueConsume[] {
  const { id, registradoEn, mes, centavos } = directo;
  const base = { id, registradoEn, mes, centavos };
  if (directo.clase === 'anticipo')
    return [{ ...base, centavos: sinIva(centavos, datos), medidas: ['ingreso'], adelantado: true }];
  if (directo.clase === 'gasto') {
    const cuentas = datos.contabilidad?.cuentaDeConceptoDeGasto;
    const cuentaId = cuentas?.get(directo.conceptoDeGastoId) ?? cuentas?.get(null);
    return [{ ...base, medidas: ['gasto', 'compra'], conceptoId: directo.conceptoDeGastoId, cuentaId }];
  }
  const medidas = [directo.clase === 'cobro_bancario' ? 'ingreso' : 'gasto'] as const;
  return delBanco({ ...directo, medidas }, datos);
}

export function hechosDe(datos: DatosDelDinero): HechoQueConsume[] {
  const { compras, aportes } = datos;
  return [
    ...compras,
    ...aportes.flatMap((aporte) => aporte.hechos ?? []).flatMap(deUnHecho),
    ...aportes.flatMap((aporte) => aporte.directos ?? []).flatMap((directo) => deDirecto(directo, datos)),
  ];
}
