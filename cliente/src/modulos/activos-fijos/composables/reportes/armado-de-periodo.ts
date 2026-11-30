import type { DepreciacionDelPeriodo, MovimientosDelPeriodo } from '../../servicios/tipos-de-reportes';
import { ETIQUETAS_DE_MOVIMIENTO, etiquetaDe } from './etiquetas-de-reporte';
import { nombreDeMes } from './meses';
import {
  columna as c,
  type ColumnaDeReporte,
  type ResultadoDeReporte,
  type SeccionDeReporte,
  type TotalDeReporte,
} from './tipos-de-reporte';

type Libro = DepreciacionDelPeriodo['libro'];

/** Las columnas de cuota que corresponden al libro pedido: con «solo fiscal» no sobra la contable. */
function columnasDeCuota(libro: Libro, contable: string, fiscal: string): ColumnaDeReporte[] {
  return [
    ...(libro === 'fiscal' ? [] : [c('contable', contable, 'monto')]),
    ...(libro === 'contable' ? [] : [c('fiscal', fiscal, 'monto')]),
  ];
}

function seccionDeTotales(titulo: string, libro: Libro, filas: object[]): SeccionDeReporte {
  return { titulo, columnas: [c('nombre', 'Nombre'), ...columnasDeCuota(libro, 'Contable', 'Fiscal')], filas };
}

function totalesDeCuotas(dto: DepreciacionDelPeriodo): TotalDeReporte[] {
  return [
    ...(dto.libro === 'fiscal'
      ? []
      : [{ etiqueta: 'Cuota contable', valor: dto.total.contable, tipo: 'monto' as const }]),
    ...(dto.libro === 'contable'
      ? []
      : [{ etiqueta: 'Cuota fiscal', valor: dto.total.fiscal, tipo: 'monto' as const }]),
    ...(dto.libro === 'contable'
      ? []
      : [
          {
            etiqueta: 'De la fiscal: bienes ociosos (aparte)',
            valor: dto.cuotaFiscalDeBienesOciosos,
            tipo: 'monto' as const,
          },
        ]),
  ];
}

const COLUMNAS_DE_IDENTIDAD = [
  ...[c('codigo', 'Código'), c('descripcion', 'Descripción'), c('claseNombre', 'Clase'), c('periodo', 'Mes', 'mes')],
];

/** El detalle: una fila por activo y mes, con su total; «Ocioso» marca la cuota que va en línea aparte. */
function seccionDeCuotas(dto: DepreciacionDelPeriodo): SeccionDeReporte {
  return {
    columnas: [
      ...COLUMNAS_DE_IDENTIDAD,
      ...columnasDeCuota(dto.libro, 'Cuota contable', 'Cuota fiscal'),
      c('ocioso', 'Ocioso'),
    ],
    filas: dto.filas.map((fila) => ({ ...fila, ocioso: fila.ocioso ? 'Ocioso' : '' })),
    pie: { codigo: 'Total', ...dto.total },
  };
}

/** La depreciación del período: cuotas por activo y mes, y totales por clase, localidad y departamento. */
export function armarDepreciacion(dto: DepreciacionDelPeriodo): ResultadoDeReporte {
  return {
    lineas: [`Meses: ${nombreDeMes(dto.desde)} a ${nombreDeMes(dto.hasta)}`],
    totales: totalesDeCuotas(dto),
    secciones: [
      seccionDeCuotas(dto),
      seccionDeTotales('Por clase', dto.libro, dto.porClase),
      seccionDeTotales('Por localidad', dto.libro, dto.porLocalidad),
      seccionDeTotales('Por departamento (centro de costo)', dto.libro, dto.porDepartamento),
    ],
  };
}

const COLUMNAS_DE_MOVIMIENTOS = [
  ...[c('fecha', 'Fecha', 'fecha'), c('tipo', 'Movimiento'), c('codigo', 'Código'), c('descripcion', 'Descripción')],
  ...[c('detalle', 'Detalle'), c('monto', 'Monto', 'monto'), c('costoFiscal', 'Costo fiscal', 'monto')],
  ...[c('precio', 'Precio', 'monto'), c('resultadoContable', 'Resultado contable', 'monto')],
  c('resultadoFiscal', 'Resultado fiscal', 'monto'),
];

/** Los movimientos del período: una sola tabla; la baja y la venta traen sus resultados contable y fiscal. */
export function armarMovimientos(dto: MovimientosDelPeriodo): ResultadoDeReporte {
  return {
    lineas: [],
    totales: [{ etiqueta: 'Movimientos', valor: dto.filas.length, tipo: 'numero' }],
    secciones: [
      {
        columnas: COLUMNAS_DE_MOVIMIENTOS,
        filas: dto.filas.map((fila) => ({ ...fila, tipo: etiquetaDe(ETIQUETAS_DE_MOVIMIENTO, fila.tipo) })),
      },
    ],
  };
}
