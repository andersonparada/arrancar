/**
 * Las compras de la finca, sin base de datos y con las fechas de la referencia: qué se compra, a qué siembra va cada
 * cosa y cuándo se paga. De aquí salen los hechos de la carga, el banco esperado y el costo de cada siembra.
 */
import {
  COSTALES,
  FECHA_DE_CORTE_DE_S1,
  INSUMOS_DE_M1,
  INSUMOS_DE_PAPAYA,
  INSUMOS_DE_S1,
  INSUMOS_DE_TABACO,
  INSUMOS_DE_TABACO_PAGADOS,
  INSUMOS_DEL_SEMILLERO,
  SERVICIOS,
  SERVICIOS_DE_S1,
  type Lote,
  type Renglon,
} from './datos.js';
import type { Finca } from './finca.js';

/** Lo que de una compra se echa a la siembra en un día, con su rubro. */
export interface AplicacionDeCompra {
  fecha: string;
  rubro: string;
  renglones: readonly Renglon[];
}

interface Compra {
  /** La de la factura, en la referencia. */
  fecha: string;
  numero: string;
  proveedor: keyof Finca['proveedores'];
  /** Si no se paga todo el mismo día. */
  pagoAparte?: { fecha: string; monto: number };
}

export interface CompraDeInsumosDeLaFinca extends Compra {
  clase: 'insumos';
  lote: Lote;
  aplicaciones: readonly AplicacionDeCompra[];
}

export interface CompraDeServicioDeLaFinca extends Compra {
  clase: 'servicio';
  descripcion: string;
  rubro: string;
  /** Cuánto va a cada lote, en centavos. */
  reparto: [lote: Lote, monto: number][];
}

export type CompraDeLaFinca = CompraDeInsumosDeLaFinca | CompraDeServicioDeLaFinca;

/** Lo que dice la factura: un renglón por artículo, aunque se aplique en varias veces. */
export function renglonesDe({ aplicaciones }: CompraDeInsumosDeLaFinca): Renglon[] {
  const porCodigo = new Map<string, Renglon>();
  for (const [codigo, cantidad, precio] of aplicaciones.flatMap(({ renglones }) => renglones)) {
    porCodigo.set(codigo, [codigo, (porCodigo.get(codigo)?.[1] ?? 0) + cantidad, precio]);
  }
  return [...porCodigo.values()];
}

export const totalDe = (compra: CompraDeLaFinca): number =>
  compra.clase === 'servicio'
    ? compra.reparto.reduce((suma, [, monto]) => suma + monto, 0)
    : renglonesDe(compra).reduce((suma, [, cantidad, precio]) => suma + cantidad * precio, 0);

const solo = (renglones: readonly Renglon[], ...codigos: string[]): Renglon[] =>
  renglones.filter(([codigo]) => codigos.includes(codigo));

type DeInsumos = Omit<CompraDeInsumosDeLaFinca, 'clase' | 'proveedor'> & { proveedor?: Compra['proveedor'] };

const insumos = (datos: DeInsumos): CompraDeInsumosDeLaFinca => ({
  clase: 'insumos',
  proveedor: 'agroservicio',
  ...datos,
});

/** La compra que se aplica entera el mismo día. */
function alDia(datos: Omit<DeInsumos, 'aplicaciones'>, rubro: string, renglones: readonly Renglon[]) {
  return insumos({ ...datos, aplicaciones: [{ fecha: datos.fecha, rubro, renglones }] });
}

const servicio = (datos: Omit<CompraDeServicioDeLaFinca, 'clase'>): CompraDeServicioDeLaFinca => ({
  clase: 'servicio',
  ...datos,
});

/** Cada una de las dos fumigaciones de M-1 lleva la mitad del insecticida: media medida por manzana. */
const MEDIO_INSECTICIDA: readonly Renglon[] = solo(INSUMOS_DE_M1, 'INS').map(([codigo, cantidad, precio]) => [
  codigo,
  cantidad / 2,
  precio,
]);

/** La semilla y el herbicida van con la siembra; el abono, en sus dos abonadas; el insecticida, en cada fumigación. */
const INSUMOS_DEL_MAIZ_DE_M1 = insumos({
  ...{ fecha: '2026-06-08', numero: 'M1-1', lote: 'M-1' },
  aplicaciones: [
    { fecha: '2026-06-08', rubro: 'Siembra', renglones: solo(INSUMOS_DE_M1, 'SEM') },
    { fecha: '2026-06-08', rubro: 'Labores culturales', renglones: solo(INSUMOS_DE_M1, 'HER') },
    { fecha: '2026-06-20', rubro: 'Fertilización', renglones: solo(INSUMOS_DE_M1, 'F15') },
    { fecha: '2026-07-11', rubro: 'Fertilización', renglones: solo(INSUMOS_DE_M1, 'URE') },
    { fecha: '2026-07-18', rubro: 'Control fitosanitario', renglones: MEDIO_INSECTICIDA },
    { fecha: '2026-08-15', rubro: 'Control fitosanitario', renglones: MEDIO_INSECTICIDA },
  ],
});

const INSUMOS_DEL_MAIZ_DE_S1 = insumos({
  ...{ fecha: '2026-07-20', numero: 'S1-1', lote: 'S-1' },
  aplicaciones: [
    { fecha: '2026-07-20', rubro: 'Siembra', renglones: solo(INSUMOS_DE_S1, 'SEM') },
    { fecha: '2026-07-20', rubro: 'Labores culturales', renglones: solo(INSUMOS_DE_S1, 'HER') },
    { fecha: '2026-08-01', rubro: 'Fertilización', renglones: solo(INSUMOS_DE_S1, 'F15', 'URE') },
    { fecha: '2026-08-01', rubro: 'Control fitosanitario', renglones: solo(INSUMOS_DE_S1, 'INS') },
  ],
});

type Maquina = [fecha: string, numero: string, rubro: string, monto: number, descripcion: string];

const deMaquina = (lote: Lote, [fecha, numero, rubro, monto, descripcion]: Maquina) =>
  servicio({ fecha, numero, rubro, descripcion, reparto: [[lote, monto]], proveedor: 'maquinaria' });

const MAQUINA_DE_M1: readonly Maquina[] = [
  ['2026-06-10', 'MQ-1', 'Preparación de tierra', SERVICIOS.mecanizacionM1, 'Preparación de tierra de M-1'],
  ['2026-07-10', 'MQ-2', 'Riego', SERVICIOS.riegoDeM1, 'Riego de auxilio de M-1'],
  ['2026-11-05', 'MQ-4', 'Cosecha', SERVICIOS.desgrane, 'Desgrane con máquina de M-1'],
];
const MAQUINA_DE_S1: readonly Maquina[] = [
  ['2026-07-17', 'MQ-5', 'Preparación de tierra', SERVICIOS_DE_S1.mecanizacion, 'Preparación de tierra de S-1'],
  [FECHA_DE_CORTE_DE_S1, 'MQ-6', 'Cosecha', SERVICIOS_DE_S1.picadora, 'Picadora con tractor y operador'],
];

const deM1 = (): CompraDeLaFinca[] => [
  INSUMOS_DEL_MAIZ_DE_M1,
  alDia({ fecha: '2026-10-26', numero: 'M1-2', lote: 'M-1' }, 'Cosecha', COSTALES),
  ...MAQUINA_DE_M1.map((datos) => deMaquina('M-1', datos)),
];

const deS1 = (): CompraDeLaFinca[] => [
  INSUMOS_DEL_MAIZ_DE_S1,
  ...MAQUINA_DE_S1.map((datos) => deMaquina('S-1', datos)),
];

/** El abono del tabaco se paga en parte: el resto queda por pagar. */
function deT1(): CompraDeLaFinca[] {
  const semillero = { fecha: '2026-09-14', numero: 'T1-1', lote: 'T-1' as const };
  const tierra = { fecha: '2026-10-09', numero: 'MQ-3', descripcion: 'Preparación de tierra de T-1' };
  const abono = { fecha: '2026-11-04', numero: 'T1-2', lote: 'T-1' as const, proveedor: 'tabacalero' as const };
  return [
    alDia(semillero, 'Siembra', INSUMOS_DEL_SEMILLERO),
    servicio({
      ...{ ...tierra, rubro: 'Preparación de tierra', proveedor: 'maquinaria' },
      reparto: [['T-1', SERVICIOS.mecanizacionT1]],
    }),
    alDia(
      { ...abono, pagoAparte: { fecha: '2026-11-10', monto: INSUMOS_DE_TABACO_PAGADOS } },
      'Fertilización',
      INSUMOS_DE_TABACO,
    ),
  ];
}

const MESES_DE_PAPAYA = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

/** El abono va a la fertilización y el fungicida, al control fitosanitario. */
function deLaPapaya(datos: Omit<DeInsumos, 'aplicaciones'>): CompraDeInsumosDeLaFinca {
  const { fecha } = datos;
  return insumos({
    ...datos,
    aplicaciones: [
      { fecha, rubro: 'Fertilización', renglones: solo(INSUMOS_DE_PAPAYA, 'FPA') },
      { fecha, rubro: 'Control fitosanitario', renglones: solo(INSUMOS_DE_PAPAYA, 'FUN') },
    ],
  });
}

/** Insumos de papaya cada mes; el riego, que desde noviembre lleva también el tabaco. */
function deCadaMes(): CompraDeLaFinca[] {
  return MESES_DE_PAPAYA.flatMap((mes) => {
    const reparto: CompraDeServicioDeLaFinca['reparto'] =
      mes >= '2026-11'
        ? [
            ['P-1', SERVICIOS.riegoConTabaco / 2],
            ['T-1', SERVICIOS.riegoConTabaco / 2],
          ]
        : [['P-1', SERVICIOS.riegoMensual]];
    const abono = { fecha: `${mes}-05`, numero: `P-${mes}`, lote: 'P-1' as const };
    const riego = { fecha: `${mes}-18`, numero: `R-${mes}`, descripcion: 'Riego del mes', rubro: 'Riego' };
    return [deLaPapaya(abono), servicio({ ...riego, reparto, proveedor: 'regante' })];
  });
}

export const comprasDeLaFinca = (): CompraDeLaFinca[] => [...deM1(), ...deS1(), ...deT1(), ...deCadaMes()];
