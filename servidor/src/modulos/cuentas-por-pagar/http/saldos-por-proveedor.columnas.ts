import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  CifrasDeSaldoDto,
  FilaDeSaldoDto,
  ReporteDeSaldosPorProveedorDto,
  TramosDto,
} from '../aplicacion/dto/saldos-al-corte.dto.js';
import { fechaLegible } from '../dominio/avisos.js';

/** Una fila del Excel de R1: un NIT, una de sus fichas, un total o una nota (corte, avisos y leyendas). */
export interface FilaExportadaDeSaldos {
  seccion: string;
  /** La moneda de los montos de la fila; vacía en las notas. */
  moneda: string | null;
  nit: string | null;
  proveedor: string;
  porVencer: string | null;
  de1a30: string | null;
  de31a60: string | null;
  de61a90: string | null;
  masDe90: string | null;
  sinVencimiento: string | null;
  totalCargos: string | null;
  saldosAFavor: string | null;
  saldoNeto: string | null;
  comprometido: string | null;
  disponible: string | null;
  sinAutorizar: string | null;
  /** En una fila extranjera: el tipo del corte y lo que su saldo neto vale en quetzales. */
  tipoDeCambio: string | null;
  equivalenteEnQuetzales: string | null;
}

const VACIA: Omit<FilaExportadaDeSaldos, 'seccion' | 'proveedor'> = {
  moneda: null,
  nit: null,
  porVencer: null,
  de1a30: null,
  de31a60: null,
  de61a90: null,
  masDe90: null,
  sinVencimiento: null,
  totalCargos: null,
  saldosAFavor: null,
  saldoNeto: null,
  comprometido: null,
  disponible: null,
  sinAutorizar: null,
  tipoDeCambio: null,
  equivalenteEnQuetzales: null,
};

const deFila = (seccion: string, moneda: string, fila: FilaDeSaldoDto): FilaExportadaDeSaldos => {
  const { nit, nombre, fichas: _fichas, proveedorId: _id, ...cifras } = fila;
  return { ...VACIA, ...cifras, moneda, seccion, nit, proveedor: nombre };
};

const deCifras = (
  { seccion, moneda }: { seccion: string; moneda: string },
  proveedor: string,
  cifras: CifrasDeSaldoDto,
): FilaExportadaDeSaldos => ({ ...VACIA, ...cifras, moneda, seccion, proveedor });

function filasDelBloque(titulo: string, moneda: string, filas: FilaDeSaldoDto[]): FilaExportadaDeSaldos[] {
  return filas.flatMap((fila) => [
    deFila(titulo, moneda, fila),
    ...(fila.fichas ?? []).map((ficha) => deFila(`${titulo} (ficha)`, moneda, ficha)),
  ]);
}

const nota = (texto: string): FilaExportadaDeSaldos => ({ ...VACIA, seccion: 'Nota', proveedor: texto });

/** La conciliación al pie: el auxiliar, la transitoria de R11 y lo que se presenta como Proveedores. */
function filasDeConciliacion({ conciliacion }: ReporteDeSaldosPorProveedorDto): FilaExportadaDeSaldos[] {
  if (!conciliacion) return [];
  const fila = (seccion: string, proveedor: string, saldoNeto: string) => ({
    ...VACIA,
    moneda: 'GTQ',
    seccion,
    proveedor,
    saldoNeto,
  });
  return [
    fila('Conciliación', 'Saldo neto de Proveedores (auxiliar)', conciliacion.saldoNetoDelAuxiliar),
    fila('Conciliación', 'Pagos a proveedores por aplicar (R11 al mismo corte)', conciliacion.pagosPorAplicar),
    fila('Conciliación', 'Proveedores, neto de pagos por aplicar', conciliacion.proveedoresNetoDePagosPorAplicar),
  ];
}

/** El renglón del porcentaje de cada tramo sobre el total de cargos. */
function filaDePorcentajes(porcentajes: TramosDto): FilaExportadaDeSaldos {
  return {
    ...VACIA,
    ...porcentajes,
    seccion: '% sobre el total de cargos',
    proveedor: 'Porcentaje de los cargos por tramo',
  };
}

/** El cuerpo de una moneda (quetzales o una extranjera): los dos bloques con sus totales, el saldo neto y los porcentajes. */
function filasDeUnaMoneda(
  moneda: string,
  { acreedores, deudores, totales }: Pick<ReporteDeSaldosPorProveedorDto, 'acreedores' | 'deudores' | 'totales'>,
): FilaExportadaDeSaldos[] {
  return [
    ...filasDelBloque('Acreedores', moneda, acreedores),
    deCifras({ seccion: 'Total acreedores', moneda }, 'Proveedores con saldo acreedor', totales.acreedores),
    ...filasDelBloque('Deudores', moneda, deudores),
    deCifras({ seccion: 'Total deudores', moneda }, 'Proveedores con saldo deudor', totales.deudores),
    {
      ...VACIA,
      moneda,
      seccion: 'Saldo neto de Proveedores',
      proveedor: 'Acreedores menos deudores',
      saldoNeto: totales.saldoNeto,
    },
    { ...filaDePorcentajes(totales.porcentajesPorTramo), moneda },
  ];
}

/** Lo que vale cada moneda extranjera en quetzales al tipo del corte, y el saldo neto de todas las secciones. */
function filasDeEquivalentes({ extranjeras, corte, saldoNetoGeneralEnQuetzales }: ReporteDeSaldosPorProveedorDto) {
  const filas = extranjeras.map(({ moneda, conversion, equivalenteEnQuetzales: equivalente }) => ({
    ...VACIA,
    moneda: 'GTQ',
    seccion: `Equivalente en quetzales al ${fechaLegible(corte)} (${moneda})`,
    proveedor: conversion.tipoDeCambio ? `Total de ${moneda} en quetzales` : 'Sin tipo de cambio',
    tipoDeCambio: conversion.tipoDeCambio,
    totalCargos: equivalente.totalCargos,
    saldosAFavor: equivalente.saldosAFavor,
    saldoNeto: equivalente.saldoNeto,
  }));
  if (extranjeras.length === 0) return filas;
  return [
    ...filas,
    {
      ...VACIA,
      moneda: 'GTQ',
      seccion: 'Saldo neto general en quetzales',
      proveedor: 'Quetzales más equivalentes de las monedas extranjeras',
      saldoNeto: saldoNetoGeneralEnQuetzales,
    },
  ];
}

/**
 * R1 en filas planas: el bloque de quetzales y el de cada moneda extranjera (cada fila dice su moneda) con sus totales, los
 * equivalentes en quetzales y, al final, el corte y las notas.
 */
export function aFilasExportadasDeSaldos(reporte: ReporteDeSaldosPorProveedorDto): FilaExportadaDeSaldos[] {
  return [
    ...filasDeUnaMoneda('GTQ', reporte),
    ...reporte.extranjeras.flatMap((seccion) => filasDeUnaMoneda(seccion.moneda, seccion)),
    ...filasDeEquivalentes(reporte),
    ...filasDeConciliacion(reporte),
    nota(`Saldos al ${fechaLegible(reporte.corte)}.`),
    ...reporte.avisos.map(({ mensaje }) => nota(mensaje)),
    ...reporte.leyendas.map(nota),
  ];
}

const dinero = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'decimal' });

/** Las columnas del Excel de R1: solo se exporta, nunca se importa. */
export const columnasDeSaldosPorProveedor: Columna[] = [
  { clave: 'seccion', titulo: 'Sección', requerido: true, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' },
  { clave: 'nit', titulo: 'NIT', requerido: false, tipo: 'texto' },
  { clave: 'proveedor', titulo: 'Proveedor', requerido: true, tipo: 'texto' },
  dinero('porVencer', 'Por vencer'),
  dinero('de1a30', '1 a 30 días'),
  dinero('de31a60', '31 a 60 días'),
  dinero('de61a90', '61 a 90 días'),
  dinero('masDe90', 'Más de 90 días'),
  dinero('sinVencimiento', 'Sin vencimiento'),
  dinero('totalCargos', 'Total cargos'),
  dinero('saldosAFavor', 'Saldos a favor'),
  dinero('saldoNeto', 'Saldo neto'),
  dinero('comprometido', 'Comprometido (cheques posfechados)'),
  dinero('disponible', 'Disponible para pagar'),
  dinero('sinAutorizar', 'Sin autorizar'),
  { clave: 'tipoDeCambio', titulo: 'Tipo de cambio', requerido: false, tipo: 'texto' },
  dinero('equivalenteEnQuetzales', 'Equivalente en quetzales'),
];
