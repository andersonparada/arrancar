/**
 * Las tablas de la finca de la demo (puntos 6 y 18 del diseño). Dinero en centavos. Las fechas son las de la referencia,
 * el lunes base 4-1-2027: `plan.ts` las corre lo mismo que se corre el lunes base.
 */
export const EMPRESA_DE_LA_FINCA = 'Finca Las Tres Ceibas (ejemplo)';
export const DUENA_DE_LA_FINCA = 'fincaduena';
export const OFICINA_DE_LA_FINCA = 'fincaoficina';
export const CAPORAL_DE_LA_FINCA = 'fincacaporal';

export const LUNES_DE_REFERENCIA = '2027-01-04';

/** Con 150,000.00 el banco bajaba del piso al enseñar desde el 18 de enero. */
export const APERTURA_DE_BANCO = 17_000_000;
export const TOPE_DEL_COBRO_DIRECTO = 500_000;

export const JORNAL = 12_800;
/** Destajo del corte de papaya en Planilla. */
export const PRECIO_DE_LA_CAJA_CORTADA = 650;
export const TARIFA_DE_CULTIVOS = 15_905;
export const BONIFICACION_DIARIA = 972;
/** Tarifa sin la bonificación: sobre ella se calculan las cargas. */
export const BASE_DEL_JORNAL = TARIFA_DE_CULTIVOS - BONIFICACION_DIARIA;
/** En diezmilésimas. */
export const FACTORES = { prestaciones: 3_055, patronales: 1_067, laboral: 483, igss: 1_550, bono14: 833 } as const;

export const PRECIOS = { maiz: 17_500, silo: 35_000, papaya: 5_500 } as const;

export type Lote = 'M-1' | 'S-1' | 'T-1' | 'P-1';

/** Una labor de la cuadrilla de temporada: la semana (0 es la del 1 de junio), el lote, la labor y sus jornales. */
export type LaborDeTemporada = [semana: number, lote: Lote, tipo: string, jornales: number];

export const LUNES_DE_LA_TEMPORADA = '2026-06-01';
/** Las semanas 0 a 3 terminan en junio: de ellas es el Bono 14 que se paga el 15 de julio. */
export const SEMANAS_DE_JUNIO = 4;

export const LABORES_DE_TEMPORADA: readonly LaborDeTemporada[] = [
  [0, 'M-1', 'Preparación de suelo', 12],
  [0, 'P-1', 'Control de malezas', 6],
  [1, 'M-1', 'Siembra', 24],
  [1, 'P-1', 'Fertilización', 6],
  [2, 'M-1', 'Fertilización', 12],
  [2, 'P-1', 'Control de malezas', 6],
  [3, 'M-1', 'Control de malezas', 18],
  [4, 'M-1', 'Control de malezas', 14],
  [4, 'P-1', 'Fumigación', 4],
  [5, 'M-1', 'Fertilización', 14],
  [5, 'P-1', 'Fertilización', 4],
  [6, 'M-1', 'Fumigación', 14],
  [6, 'P-1', 'Control de malezas', 4],
  [7, 'S-1', 'Siembra', 14],
  [7, 'P-1', 'Fumigación', 4],
  [8, 'S-1', 'Fertilización', 4],
  [8, 'P-1', 'Control de malezas', 8],
  [9, 'M-1', 'Control de malezas', 8],
  [9, 'P-1', 'Fumigación', 4],
  [10, 'M-1', 'Fumigación', 6],
  [10, 'P-1', 'Control de malezas', 6],
  [11, 'S-1', 'Control de malezas', 6],
  [11, 'P-1', 'Fertilización', 6],
  [12, 'P-1', 'Control de malezas', 6],
  [13, 'P-1', 'Control de malezas', 12],
  [14, 'P-1', 'Corte', 2],
  [14, 'P-1', 'Control de malezas', 10],
  [15, 'M-1', 'Dobla', 6],
  [15, 'P-1', 'Corte', 2],
  [15, 'T-1', 'Semillero', 4],
  [16, 'M-1', 'Dobla', 8],
  [16, 'P-1', 'Corte', 2],
  [16, 'T-1', 'Semillero', 2],
  [17, 'P-1', 'Corte', 6],
  [17, 'T-1', 'Semillero', 6],
  [18, 'P-1', 'Corte', 6],
  [18, 'T-1', 'Semillero', 6],
  [19, 'S-1', 'Corte para silo', 12],
  [19, 'P-1', 'Corte', 6],
  [20, 'P-1', 'Corte', 4],
  [20, 'T-1', 'Semillero', 8],
  [21, 'M-1', 'Tapisca', 40],
  [21, 'P-1', 'Corte', 4],
  [21, 'T-1', 'Semillero', 4],
];

/** Los tipos de labor que la cuadrilla usa y Cultivos no trae, con el rubro al que va su costo. */
export const TIPOS_DE_LABOR_PROPIOS: readonly [nombre: string, rubro: string][] = [
  ['Semillero', 'Siembra'],
  ['Trasplante', 'Siembra'],
  ['Dobla', 'Labores culturales'],
  ['Limpia', 'Labores culturales'],
  ['Calza', 'Labores culturales'],
  ['Capado', 'Labores culturales'],
  ['Deshije', 'Labores culturales'],
  ['Tapisca', 'Cosecha'],
  ['Corte para silo', 'Cosecha'],
  ['Corte de papaya', 'Cosecha'],
];

/** Las cajas de cada corte de papaya; después de los seis primeros, 90. */
export const CAJAS_DE_LOS_PRIMEROS_CORTES = [30, 40, 50, 60, 70, 80] as const;
export const CAJAS_DE_UN_CORTE = 90;

export interface ArticuloDeLaFinca {
  codigo: string;
  nombre: string;
  unidad: string;
  tipo: 'materia_prima' | 'suministros' | 'producto_terminado';
}

const articulo = (codigo: string, nombre: string, unidad: string): ArticuloDeLaFinca => ({
  ...{ codigo, nombre, unidad },
  tipo: 'materia_prima',
});
const cosechado = (codigo: string, nombre: string, unidad: string): ArticuloDeLaFinca => ({
  ...articulo(codigo, nombre, unidad),
  tipo: 'producto_terminado',
});

export const ARTICULOS: readonly ArticuloDeLaFinca[] = [
  articulo('SEM', 'Semilla de maíz (bolsa)', 'Bolsa'),
  articulo('F15', 'Abono 15-15-15', 'Quintal'),
  articulo('URE', 'Urea', 'Quintal'),
  articulo('HER', 'Herbicida', 'Litro'),
  articulo('INS', 'Insecticida (por manzana)', 'Unidad'),
  { ...articulo('COS', 'Costal', 'Unidad'), tipo: 'suministros' },
  articulo('FPA', 'Abono para papaya', 'Quintal'),
  articulo('FUN', 'Fungicida para papaya', 'Litro'),
  articulo('TSE', 'Insumos del semillero de tabaco', 'Unidad'),
  articulo('FTA', 'Abono para tabaco', 'Quintal'),
  cosechado('MAIZ', 'Maíz en grano', 'Quintal'),
  cosechado('SILO', 'Maíz picado para silo (verde)', 'Tonelada métrica'),
  cosechado('PAP', 'Papaya (caja)', 'Caja'),
];

/** Insumos: código, cantidad y precio por unidad (lo que la finca paga, con IVA). */
export type Renglon = [codigo: string, cantidad: number, precio: number];

export const INSUMOS_DE_M1: readonly Renglon[] = [
  ['SEM', 8, 62_500],
  ['F15', 24, 31_000],
  ['URE', 16, 29_500],
  ['HER', 16, 5_500],
  ['INS', 8, 12_000],
];
export const COSTALES: readonly Renglon[] = [['COS', 440, 350]];
export const INSUMOS_DE_PAPAYA: readonly Renglon[] = [
  ['FPA', 10, 31_000],
  ['FUN', 4, 12_500],
];
export const INSUMOS_DEL_SEMILLERO: readonly Renglon[] = [['TSE', 1, 240_000]];
export const INSUMOS_DE_TABACO: readonly Renglon[] = [['FTA', 40, 50_000]];

export const SERVICIOS = {
  mecanizacionM1: 480_000,
  riegoDeM1: 200_000,
  desgrane: 264_000,
  mecanizacionT1: 640_000,
  riegoMensual: 120_000,
  /** Desde noviembre lleva también T-1. */
  riegoConTabaco: 240_000,
} as const;

export const INSUMOS_DE_TABACO_PAGADOS = 1_000_000;

export const TONELADAS_DE_S1 = 60;
export const FECHA_DE_CORTE_DE_S1 = '2026-10-16';
export const INSUMOS_DE_S1: readonly Renglon[] = [
  ['SEM', 3, 62_500],
  ['F15', 9, 31_000],
  ['URE', 6, 29_500],
  ['HER', 6, 5_500],
  ['INS', 3, 12_000],
];
export const SERVICIOS_DE_S1 = { mecanizacion: 180_000, picadora: 270_000 } as const;

export const PRESUPUESTO_DE_P1 = 4_800_000;
export const SALDO_INICIAL_DE_P1 = 4_650_000;

export interface CompradorDeLaFinca {
  clave: 'coyote' | 'ganadero' | 'intermediario' | 'comprador';
  nombre: string;
}

export const COMPRADORES: readonly CompradorDeLaFinca[] = [
  { clave: 'coyote', nombre: 'Acopio Barranco' },
  { clave: 'ganadero', nombre: 'Ganadera Guayabal' },
  { clave: 'intermediario', nombre: 'Granos Platanar' },
  { clave: 'comprador', nombre: 'Molino Cedral' },
];

export interface VentaDeMaiz {
  /** Fecha de referencia. */
  fecha: string;
  comprador: CompradorDeLaFinca['clave'];
  quintales: number;
  condicion: 'contado' | 'credito';
}

export const COSECHA_DE_MAIZ = { fecha: '2026-11-06', quintales: 440 } as const;

export const VENTAS_DE_MAIZ: readonly VentaDeMaiz[] = [
  { fecha: '2026-11-09', comprador: 'coyote', quintales: 100, condicion: 'contado' },
  { fecha: '2026-11-16', comprador: 'coyote', quintales: 100, condicion: 'contado' },
  { fecha: '2026-11-23', comprador: 'intermediario', quintales: 140, condicion: 'credito' },
  { fecha: '2026-12-14', comprador: 'comprador', quintales: 100, condicion: 'credito' },
];

export const COBROS_DE_MAIZ = [
  { fecha: '2026-12-11', comprador: 'intermediario', monto: 2_450_000 },
  { fecha: '2026-12-21', comprador: 'comprador', monto: 1_000_000 },
] as const;

export const CIERRE_DE_M1 = '2026-12-18';
