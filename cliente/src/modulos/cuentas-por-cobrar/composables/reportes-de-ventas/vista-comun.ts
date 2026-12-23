import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReporteDeVentas } from '../../servicios/reportes-de-ventas.api';
import type { Celda, TipoDeCelda } from '../reportes-de-cartera/tabla-de-cartera';
import { nombreDelValor } from './nombres-de-valores';
import { lineaDelPeriodo, seccionDe, type VistaDeReporte } from './vista-de-reporte';

type Columna = ReporteDeVentas['secciones'][number]['columnas'][number];
type Fila = ReporteDeVentas['secciones'][number]['filas'][number];

const TIPOS: Record<Columna['tipo'], TipoDeCelda> = {
  texto: 'texto',
  entero: 'entero',
  decimal: 'dinero',
  fecha: 'fecha',
  siNo: 'texto',
};

/** El «antes del cambio» de la auditoría es largo: se muestra plegado. */
const tipoDe = ({ clave, tipo }: Columna): TipoDeCelda => (clave === 'detalle' ? 'detalle' : TIPOS[tipo]);

function celda(seccion: string, clave: string, valor: Fila[string]): Celda {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  return typeof valor === 'string' ? nombreDelValor(seccion, clave, valor) : valor;
}

/** El servidor manda el dinero con dos decimales y las cuentas como enteros. */
const valorDelTotal = (valor: string): string =>
  valor.includes('.') ? formatearMonto(valor) : Number(valor).toLocaleString('es-GT');

function seccionComun({ clave: seccion, titulo, columnas, filas }: ReporteDeVentas['secciones'][number]) {
  return seccionDe(
    titulo,
    columnas.map((columna) => ({ clave: columna.clave, titulo: columna.titulo, tipo: tipoDe(columna) })),
    filas.map((fila) => ({
      celdas: Object.fromEntries(columnas.map(({ clave }) => [clave, celda(seccion, clave, fila[clave] ?? null)])),
    })),
  );
}

/** La forma común que mandan los reportes de ventas, caja y auditoría. */
export function vistaComun(reporte: ReporteDeVentas): VistaDeReporte {
  return {
    titulo: reporte.titulo,
    lineas: [lineaDelPeriodo(reporte.desde, reporte.hasta), ...(reporte.filtros ? [reporte.filtros] : [])],
    parcial: reporte.parcial,
    avisos: reporte.notas,
    totales: reporte.totales.map(({ etiqueta, valor }) => ({ etiqueta, valor: valorDelTotal(valor) })),
    secciones: reporte.secciones.map(seccionComun),
  };
}
