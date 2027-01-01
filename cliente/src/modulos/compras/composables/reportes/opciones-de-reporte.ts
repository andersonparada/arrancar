/** Qué reportes se ofrecen, qué filtros lleva cada uno y cómo se escribe cada celda. */
import { formatearFecha, formatearMonto, formatearFechaEscrita } from '@/modulos/core/utilidades/formato';
import type {
  ClaveDeReporte,
  ColumnaDeReporte,
  ConsultaDeReporte,
  CualesOrdenes,
  ReporteDeCompras,
} from '../../servicios/reportes.api';
import { cantidad } from '../ordenes/detalles-de-orden';

interface ReporteOfrecido {
  valor: ClaveDeReporte;
  texto: string;
  /** Además de ver los reportes. */
  permiso?: string;
}

const REPORTES: readonly ReporteOfrecido[] = [
  { valor: 'ordenes', texto: 'Pedido, recibido y facturado' },
  { valor: 'sin-factura', texto: 'Recibido sin factura' },
  { valor: 'diferencias', texto: 'Diferencias aceptadas', permiso: 'compras.facturas.ver' },
  { valor: 'sin-orden', texto: 'Compras sin orden', permiso: 'libro-de-compras.documentos.ver' },
];

export const CUALES: readonly { valor: CualesOrdenes; texto: string }[] = [
  { valor: 'pendientes', texto: 'Lo que falta por llegar' },
  { valor: 'atrasadas', texto: 'Lo atrasado' },
  { valor: 'todas', texto: 'Todas, por fecha' },
];

export const reportesPara = (puede: (permiso: string) => boolean): ReporteOfrecido[] =>
  REPORTES.filter((r) => !r.permiso || puede(r.permiso));

export interface Filtros {
  reporte: ClaveDeReporte;
  cuales: CualesOrdenes;
  desde: string;
  hasta: string;
}

export const llevaFechas = ({ reporte, cuales }: Filtros): boolean =>
  reporte === 'diferencias' || reporte === 'sin-orden' || (reporte === 'ordenes' && cuales === 'todas');

/** Solo lo que el reporte usa: una fecha vacía la pone el servidor. */
export function consultaDe(filtros: Filtros): ConsultaDeReporte {
  const { reporte, cuales, desde, hasta } = filtros;
  const deOrdenes = reporte === 'ordenes' ? { cuales } : {};
  if (!llevaFechas(filtros)) return deOrdenes;
  return { ...deOrdenes, ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) };
}

/** Por qué no se puede pedir todavía; nulo si se puede. */
export const errorDeFechas = (filtros: Filtros): string | null =>
  llevaFechas(filtros) && filtros.desde && filtros.hasta && filtros.desde > filtros.hasta
    ? 'La fecha «Desde» no puede ser después de «Hasta».'
    : null;

export function textoDeCelda(valor: string | null, { tipo }: ColumnaDeReporte): string {
  if (valor === null || valor === '') return '—';
  if (tipo === 'fecha') return formatearFecha(valor);
  if (tipo === 'monto') return formatearMonto(valor).replace(/^Q\s?/, '');
  return tipo === 'numero' ? cantidad(valor) : valor;
}

export const esNumerica = ({ tipo }: ColumnaDeReporte): boolean => tipo === 'numero' || tipo === 'monto';

export interface TarjetaDeFila {
  titulo: string;
  detalle: string;
  datos: { titulo: string; valor: string }[];
}

/** En el celular cada fila es una tarjeta: las dos primeras columnas la nombran y lo vacío no se pinta. */
export function tarjetasDe({ columnas, filas }: ReporteDeCompras): TarjetaDeFila[] {
  // El número de orden suelto no dice qué es.
  const prefijo = columnas[1]?.titulo === 'Orden' ? 'Orden ' : '';
  return filas.map((fila) => ({
    titulo: fila[0] ?? '—',
    detalle: fila[1] ? `${prefijo}${fila[1]}` : '',
    datos: columnas.slice(2).flatMap((columna, i) => {
      const valor = fila[i + 2] ?? null;
      return valor === null ? [] : [{ titulo: columna.titulo, valor: textoDeCelda(valor, columna) }];
    }),
  }));
}

export const lineaDelPeriodo = ({ periodo }: ReporteDeCompras): string =>
  periodo.desde
    ? `Del ${formatearFechaEscrita(periodo.desde)} al ${formatearFechaEscrita(periodo.hasta)}`
    : `Al ${formatearFechaEscrita(periodo.hasta)}`;
