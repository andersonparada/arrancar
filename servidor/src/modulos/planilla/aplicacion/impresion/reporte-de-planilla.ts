import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  ColumnaDelReporte,
  EmpresaParaImprimir,
  FilaDelReporte,
  PlanillaParaImprimir,
  ReciboImprimible,
  ReporteDePlanilla,
  SumasDelReporte,
} from '../dto/impresion.dto.js';
import { CONCEPTO_GENERICO_DE_EMBARGO } from '../dto/rotulo-de-embargos.js';

const ORDEN_DE_TIPOS = ['ingreso', 'descuento', 'aporte_patronal', 'provision'] as const;

/** Los conceptos que aparecen en algún recibo, primero ingresos, luego descuentos, aportes y provisiones, cada grupo en el orden del recibo. */
function columnasDe(recibos: ReciboImprimible[]): ColumnaDelReporte[] {
  const vistos = new Map<string, ColumnaDelReporte & { orden: number }>();
  for (const { lineas } of recibos) {
    for (const linea of lineas) {
      if (vistos.has(linea.conceptoId)) continue;
      const { conceptoId, codigo, tipo, ordenEnRecibo: orden } = linea;
      const nombre = conceptoId === CONCEPTO_GENERICO_DE_EMBARGO ? 'Embargos judiciales' : linea.nombreDelConcepto;
      vistos.set(conceptoId, { conceptoId, codigo, nombre, tipo, orden });
    }
  }
  return [...vistos.values()]
    .sort((a, b) => ORDEN_DE_TIPOS.indexOf(a.tipo) - ORDEN_DE_TIPOS.indexOf(b.tipo) || a.orden - b.orden)
    .map(({ orden, ...columna }) => columna);
}

/** Lo que el recibo tiene por concepto, sumando si el concepto aparece en más de una línea. */
function montosDe(recibo: ReciboImprimible): Record<string, string> {
  const centavos = new Map<string, number>();
  for (const linea of recibo.lineas) {
    centavos.set(linea.conceptoId, (centavos.get(linea.conceptoId) ?? 0) + aCentavos(linea.monto ?? '0'));
  }
  return Object.fromEntries([...centavos].map(([conceptoId, monto]) => [conceptoId, deCentavos(monto)]));
}

function filaDe(recibo: ReciboImprimible): FilaDelReporte {
  return {
    reciboId: recibo.id,
    numero: recibo.numero,
    codigoDelTrabajador: recibo.codigoDelTrabajador,
    nombreDelTrabajador: recibo.nombreDelTrabajador,
    diasPagados: recibo.diasPagados,
    montos: montosDe(recibo),
    devengado: recibo.devengado ?? '0.00',
    descuentos: recibo.descuentos ?? '0.00',
    neto: recibo.neto ?? '0.00',
    aportes: recibo.aportes ?? '0.00',
    provisiones: recibo.provisiones ?? '0.00',
  };
}

/** La suma de las filas en centavos enteros, sin errores de redondeo. */
function totalesDe(filas: FilaDelReporte[]): SumasDelReporte {
  const sumar = (valor: (fila: FilaDelReporte) => string | undefined) =>
    deCentavos(filas.reduce((suma, fila) => suma + aCentavos(valor(fila) ?? '0'), 0));
  const conceptos = new Set(filas.flatMap((fila) => Object.keys(fila.montos)));
  return {
    montos: Object.fromEntries([...conceptos].map((id) => [id, sumar((fila) => fila.montos[id])])),
    devengado: sumar((fila) => fila.devengado),
    descuentos: sumar((fila) => fila.descuentos),
    neto: sumar((fila) => fila.neto),
    aportes: sumar((fila) => fila.aportes),
    provisiones: sumar((fila) => fila.provisiones),
  };
}

/** Arma la planilla del período con los recibos que el usuario ve; es función pura. */
export function armarReporteDePlanilla(datos: {
  planilla: PlanillaParaImprimir;
  empresa: EmpresaParaImprimir;
  recibos: ReciboImprimible[];
}): ReporteDePlanilla {
  const filas = datos.recibos.map(filaDe);
  return {
    planilla: datos.planilla,
    empresa: datos.empresa,
    columnas: columnasDe(datos.recibos),
    filas,
    totales: totalesDe(filas),
  };
}
