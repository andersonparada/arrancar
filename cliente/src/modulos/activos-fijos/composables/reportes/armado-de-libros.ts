import type { CuadroFiscalYContable, RegistroDeActivos } from '../../servicios/tipos-de-reportes';
import { ETIQUETAS_DE_ESTADO, etiquetaDe } from './etiquetas-de-reporte';
import { nombreDeMes } from './meses';
import { columna as c, type ResultadoDeReporte, type TotalDeReporte } from './tipos-de-reporte';

const COLUMNAS_DE_REGISTRO = [
  ...[c('codigo', 'Código'), c('descripcion', 'Descripción'), c('claseNombre', 'Clase'), c('estado', 'Estado')],
  ...[c('fechaDeAdquisicion', 'Adquirido', 'fecha'), c('documentoDeOrigen', 'Documento'), c('proveedor', 'Proveedor')],
  ...[c('costo', 'Costo', 'monto'), c('depreciacionAcumuladaContable', 'Dep. acumulada contable', 'monto')],
  ...[c('valorEnLibros', 'Valor en libros', 'monto'), c('baseFiscal', 'Base fiscal', 'monto')],
  ...[c('depreciacionAcumuladaFiscal', 'Dep. acumulada fiscal', 'monto'), c('localidadNombre', 'Localidad')],
  c('responsable', 'Responsable'),
];

const COLUMNAS_DE_CLASE = [
  ...[c('clase', 'Clase'), c('costo', 'Costo', 'monto'), c('depreciacionAcumuladaContable', 'Dep. contable', 'monto')],
  ...[c('valorEnLibros', 'Valor en libros', 'monto'), c('baseFiscal', 'Base fiscal', 'monto')],
  ...[
    c('depreciacionAcumuladaFiscal', 'Dep. fiscal', 'monto'),
    c('valorFiscalPorDepreciar', 'Fiscal por depreciar', 'monto'),
  ],
];

/** El registro: una tabla por activo con su total y otra con los totales por clase. */
export function armarRegistro(dto: RegistroDeActivos): ResultadoDeReporte {
  const { total } = dto;
  const totales: TotalDeReporte[] = [
    { etiqueta: 'Costo', valor: total.costo, tipo: 'monto' },
    { etiqueta: 'Depreciación acumulada contable', valor: total.depreciacionAcumuladaContable, tipo: 'monto' },
    { etiqueta: 'Valor en libros', valor: total.valorEnLibros, tipo: 'monto' },
    { etiqueta: 'Valor fiscal por depreciar', valor: total.valorFiscalPorDepreciar, tipo: 'monto' },
  ];
  return {
    lineas: [`Corte: ${nombreDeMes(dto.corte)}`],
    totales,
    secciones: [
      {
        columnas: COLUMNAS_DE_REGISTRO,
        filas: dto.filas.map((fila) => ({ ...fila, estado: etiquetaDe(ETIQUETAS_DE_ESTADO, fila.estado) })),
        pie: { codigo: 'Total', ...total },
      },
      { titulo: 'Totales por clase', columnas: COLUMNAS_DE_CLASE, filas: dto.totalesPorClase },
    ],
  };
}

const COLUMNAS_DEL_CUADRO = [
  ...[c('codigo', 'Código'), c('descripcion', 'Descripción'), c('claseNombre', 'Clase')],
  ...[c('valorEnLibros', 'Valor en libros', 'monto'), c('valorFiscalPorDepreciar', 'Fiscal por depreciar', 'monto')],
  c('diferenciaTemporaria', 'Diferencia temporaria', 'monto'),
];

/** Las cifras del ISR, solo como cifras: el reporte no calcula el impuesto. */
function totalesDelIsr(dto: CuadroFiscalYContable): TotalDeReporte[] {
  if (!dto.isr) return [];
  const { isr } = dto;
  const neto: TotalDeReporte = isr.activoNetoContableDelAnioAnterior
    ? {
        etiqueta: 'Activo fijo neto contable al cierre del año anterior',
        valor: isr.activoNetoContableDelAnioAnterior,
        tipo: 'monto',
      }
    : {
        etiqueta: 'Activo fijo neto contable al cierre del año anterior',
        valor: `Falta cerrar ${nombreDeMes(isr.cierreDelAnioAnterior)}`,
        tipo: 'texto',
      };
  return [
    { etiqueta: `Depreciación fiscal de ${dto.anio} (deducible)`, valor: isr.depreciacionFiscalDelAnio, tipo: 'monto' },
    {
      etiqueta: 'Cuota fiscal de bienes ociosos (riesgo de no deducibilidad, art. 25)',
      valor: isr.cuotaFiscalDeBienesOciosos,
      tipo: 'monto',
    },
    neto,
  ];
}

/** El cuadro: valor en libros contra valor fiscal por activo, más las cifras del ISR cuando la empresa las tiene. */
export function armarCuadro(dto: CuadroFiscalYContable): ResultadoDeReporte {
  const { total } = dto;
  return {
    lineas: [`Corte: ${nombreDeMes(dto.corte)}`],
    totales: [
      { etiqueta: 'Valor en libros', valor: total.valorEnLibros, tipo: 'monto' },
      { etiqueta: 'Valor fiscal por depreciar', valor: total.valorFiscalPorDepreciar, tipo: 'monto' },
      { etiqueta: 'Diferencia temporaria', valor: total.diferenciaTemporaria, tipo: 'monto' },
      ...totalesDelIsr(dto),
    ],
    secciones: [{ columnas: COLUMNAS_DEL_CUADRO, filas: dto.filas, pie: { codigo: 'Total', ...total } }],
  };
}
