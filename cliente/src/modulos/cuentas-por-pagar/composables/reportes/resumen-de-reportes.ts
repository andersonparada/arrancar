import { formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import type {
  ReporteDeDocumentosAUnaFecha,
  ReporteDeSaldosPorProveedor,
  SeccionDeSaldosEnMoneda,
  TotalesDeDocumentosEnMoneda,
} from '../../servicios/tipos-de-reportes';

export interface TotalDelReporte {
  etiqueta: string;
  valor: string;
  /** Resalta la cifra principal. */
  destacado?: boolean;
}

/**
 * Una cifra de una moneda extranjera: en su moneda y, si hay tipo al corte, lo que equivale en quetzales; sin tipo lo dice
 * (nunca se suma con la de otra moneda).
 */
export function totalEnMoneda(
  etiqueta: string,
  moneda: string,
  { monto, equivalente }: { monto: string; equivalente: string | null },
): TotalDelReporte {
  const aparte = equivalente ? ` (≈ ${formatearMonto(equivalente, 'GTQ')})` : ' (sin tipo de cambio al corte)';
  return { etiqueta: `${etiqueta} en ${moneda}`, valor: `${formatearMonto(monto, moneda)}${aparte}` };
}

/** Las cifras de arriba de R1: lo que se debe, lo que nos deben y el saldo neto de Proveedores. */
export function totalesDeSaldos({
  totales,
  saldoNetoGeneralEnQuetzales,
}: ReporteDeSaldosPorProveedor): TotalDelReporte[] {
  const general = saldoNetoGeneralEnQuetzales
    ? [
        {
          etiqueta: 'Saldo neto de todas las monedas, en quetzales',
          valor: formatearMonto(saldoNetoGeneralEnQuetzales, 'GTQ'),
        },
      ]
    : [];
  return [
    ...general,
    { etiqueta: 'Saldo neto de Proveedores', valor: formatearMonto(totales.saldoNeto), destacado: true },
    { etiqueta: 'Saldo acreedor (se debe)', valor: formatearMonto(totales.acreedores.saldoNeto) },
    { etiqueta: 'Saldo deudor (nos deben)', valor: formatearMonto(totales.deudores.saldoNeto) },
    { etiqueta: 'Total de cargos', valor: formatearMonto(totales.totalCargos) },
    { etiqueta: 'Comprometido (posfechados)', valor: formatearMonto(totales.acreedores.comprometido) },
    { etiqueta: 'Disponible para pagar', valor: formatearMonto(totales.acreedores.disponible ?? '0') },
  ];
}

/** Las sumas de lo filtrado por moneda; sin `totalesPorMoneda` (servidor viejo) son las de quetzales. */
export function totalesPorMonedaDe(reporte: ReporteDeDocumentosAUnaFecha): TotalesDeDocumentosEnMoneda[] {
  if (reporte.totalesPorMoneda && reporte.totalesPorMoneda.length > 0) return reporte.totalesPorMoneda;
  return [{ ...reporte.totales, moneda: 'GTQ', cantidad: reporte.total, saldoEnQuetzales: null }];
}

function cifrasDeUnaMoneda(totales: TotalesDeDocumentosEnMoneda): TotalDelReporte[] {
  const dar = (valor: string) => formatearMonto(valor, totales.moneda);
  return [
    { etiqueta: 'Total facturado', valor: dar(totales.total) },
    { etiqueta: 'Retenciones', valor: dar(totales.retenciones) },
    { etiqueta: 'Pagado', valor: dar(totales.pagado) },
    { etiqueta: 'Comprometido', valor: dar(totales.comprometido) },
    { etiqueta: 'Disponible para pagar', valor: dar(totales.disponible) },
  ];
}

/**
 * Las cifras de arriba de R2: de todo lo filtrado, no solo de la página que se ve. Con una sola moneda son las de
 * siempre; con varias, un saldo por moneda (cada una en la suya) y el saldo general en quetzales si todas tienen tipo.
 */
export function totalesDeDocumentos(reporte: ReporteDeDocumentosAUnaFecha): TotalDelReporte[] {
  const grupos = totalesPorMonedaDe(reporte);
  const cantidad = { etiqueta: reporte.total === 1 ? 'Documento' : 'Documentos', valor: String(reporte.total) };
  const [unico] = grupos;
  if (grupos.length === 1 && unico) {
    return [
      { etiqueta: 'Saldo', valor: formatearMonto(unico.saldo, unico.moneda), destacado: true },
      cantidad,
      ...cifrasDeUnaMoneda(unico),
    ];
  }
  const saldos = grupos.map((grupo) => ({
    etiqueta: `Saldo en ${grupo.moneda}`,
    valor: formatearMonto(grupo.saldo, grupo.moneda),
    destacado: true,
  }));
  const general = reporte.saldoGeneralEnQuetzales;
  return [
    ...saldos,
    ...(general ? [{ etiqueta: 'Saldo general en quetzales', valor: formatearMonto(general) }] : []),
    cantidad,
  ];
}

export interface FilaDeConciliacion {
  etiqueta: string;
  valor: string;
  /** La última línea: lo que se presenta como Proveedores. */
  total?: boolean;
}

/** La conciliación al pie de R1; no hay si se filtró por proveedor o por autorización (el servidor no la manda). */
export function filasDeConciliacion({ conciliacion }: ReporteDeSaldosPorProveedor): FilaDeConciliacion[] | null {
  if (!conciliacion) return null;
  return [
    { etiqueta: 'Saldo neto de Proveedores (auxiliar)', valor: formatearMonto(conciliacion.saldoNetoDelAuxiliar) },
    { etiqueta: 'Menos: pagos a proveedores por aplicar', valor: formatearMonto(conciliacion.pagosPorAplicar) },
    {
      etiqueta: 'Proveedores, neto de pagos por aplicar',
      valor: formatearMonto(conciliacion.proveedoresNetoDePagosPorAplicar),
      total: true,
    },
  ];
}

/** El reporte de saldos está vacío cuando no hay proveedores con saldo en ninguno de los dos bloques. */
export const reporteDeSaldosVacio = (reporte: ReporteDeSaldosPorProveedor): boolean =>
  reporte.acreedores.length === 0 && reporte.deudores.length === 0 && (reporte.extranjeras ?? []).length === 0;

/** Las cifras de arriba de una moneda extranjera de R1, en su moneda y con su equivalente al tipo del corte. */
export function totalesDeSaldosEnMoneda(seccion: SeccionDeSaldosEnMoneda): TotalDelReporte[] {
  const { moneda, totales, equivalenteEnQuetzales: equivale, conversion } = seccion;
  const en = (valor: string) => formatearMonto(valor, moneda);
  return [
    { etiqueta: `Saldo neto en ${moneda}`, valor: en(totales.saldoNeto), destacado: true },
    {
      etiqueta: 'Equivale en quetzales',
      valor: equivale.saldoNeto ? formatearMonto(equivale.saldoNeto, 'GTQ') : 'Sin tipo de cambio al corte',
    },
    {
      etiqueta: 'Tipo de cambio del corte',
      valor: conversion.tipoDeCambio ? formatearTipoDeCambio(conversion.tipoDeCambio) : '—',
    },
    { etiqueta: 'Saldo acreedor (se debe)', valor: en(totales.acreedores.saldoNeto) },
    { etiqueta: 'Saldo deudor (nos deben)', valor: en(totales.deudores.saldoNeto) },
    { etiqueta: 'Disponible para pagar', valor: en(totales.acreedores.disponible ?? '0') },
  ];
}
