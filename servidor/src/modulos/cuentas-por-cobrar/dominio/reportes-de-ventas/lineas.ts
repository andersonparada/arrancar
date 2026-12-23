import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { listables, notasDeControl } from './detalle-de-control.js';
import type { LineaLeida } from './filas-leidas.js';
import {
  agrupar,
  dinero,
  fecha,
  suma,
  texto,
  totalDinero,
  totalEntero,
  type CuerpoDeReporte,
  type FilaDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

/** Suma cantidades `numeric(14,4)` sin coma flotante. */
const DIEZ_MILESIMAS = 10_000;
const cantidadDe = (lineas: readonly LineaLeida[]) =>
  String(suma(lineas, (l) => Math.round(Number(l.cantidad) * DIEZ_MILESIMAS)) / DIEZ_MILESIMAS);

function filaDeProducto(producto: string, lineas: LineaLeida[], verCostos: boolean): FilaDeReporte {
  const sinIva = suma(lineas, (l) => l.ingresoSinIvaCentavos);
  const base = {
    producto,
    cantidad: cantidadDe(lineas),
    ingreso: deCentavos(suma(lineas, (l) => l.totalCentavos)),
    ingresoSinIva: deCentavos(sinIva),
  };
  if (!verCostos) return base;
  const sinCosto = lineas.some((l) => l.costoCentavos === null);
  const costo = suma(lineas, (l) => l.costoCentavos ?? 0);
  return {
    ...base,
    costo: sinCosto ? null : deCentavos(costo),
    margen: sinCosto ? null : deCentavos(sinIva - costo),
  };
}

const columnasDeProducto = (verCostos: boolean) => [
  texto('producto', 'Producto'),
  texto('cantidad', 'Cantidad'),
  dinero('ingreso', 'Cobrado'),
  dinero('ingresoSinIva', 'Ingreso sin IVA'),
  ...(verCostos ? [dinero('costo', 'Costo'), dinero('margen', 'Margen')] : []),
];

const totalesDeProductos = (lineas: readonly LineaLeida[]) => [
  totalDinero(
    'ingreso',
    'Cobrado',
    suma(lineas, (l) => l.totalCentavos),
  ),
  totalDinero(
    'ingresoSinIva',
    'Ingreso sin IVA',
    suma(lineas, (l) => l.ingresoSinIvaCentavos),
  ),
];

/** «Ventas por producto»: cantidad e ingreso; costo y margen solo con permiso (§15.1). */
export function armarVentasPorProducto(lineas: readonly LineaLeida[], verCostos: boolean): CuerpoDeReporte {
  const grupos = agrupar(lineas, (l) => l.producto).sort(([a], [b]) => a.localeCompare(b));
  const sinCosto = verCostos && lineas.some((l) => l.costoCentavos === null);
  return {
    totales: totalesDeProductos(lineas),
    notas: sinCosto ? ['Los productos con líneas sin costo a la vista no muestran costo ni margen.'] : [],
    secciones: [
      {
        clave: 'productos',
        titulo: 'Productos',
        columnas: columnasDeProducto(verCostos),
        filas: grupos.map(([producto, del]) => filaDeProducto(producto, del, verCostos)),
      },
    ],
  };
}

const DESCARGAS: Record<string, string> = { pendiente: 'Pendiente de descargar', no_aplica: 'No se descarga' };

const COLUMNAS_SIN_DESCARGA = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('caja', 'Caja'),
  texto('vendedor', 'Vendedor'),
  texto('producto', 'Producto'),
  texto('cantidad', 'Cantidad'),
  texto('descarga', 'Descarga'),
  dinero('total', 'Total'),
];

const filaSinDescarga = (l: LineaLeida): FilaDeReporte => ({
  fecha: l.fecha,
  numero: l.numero,
  caja: l.caja,
  vendedor: l.vendedor,
  producto: l.producto,
  cantidad: l.cantidad,
  descarga: DESCARGAS[l.estadoDeDescarga] ?? l.estadoDeDescarga,
  total: deCentavos(l.totalCentavos),
});

const seccionDeAnuladas = (lineas: readonly LineaLeida[]): SeccionDeReporte => ({
  clave: 'anuladas-sin-descarga',
  titulo: 'Anuladas que nunca salieron',
  columnas: [fecha('fechaDeAnulacion', 'Anulada'), ...COLUMNAS_SIN_DESCARGA],
  filas: lineas.map((l) => ({ fechaDeAnulacion: l.fechaDeAnulacion, ...filaSinDescarga(l) })),
});

const totalDe = (lineas: readonly LineaLeida[]) => suma(lineas, (l) => l.totalCentavos);

/**
 * «Ventas de bienes sin descarga»: lo vendido que no salió de Inventarios (§24.2). No se puede apagar. Lo anulado que
 * se entregó y nunca salió va aparte y no se suma con lo vigente.
 */
export function armarVentasSinDescarga(lineas: readonly LineaLeida[], verControl: boolean): CuerpoDeReporte {
  const vigentes = lineas.filter((l) => l.fechaDeAnulacion === null);
  const anuladas = lineas.filter((l) => l.fechaDeAnulacion !== null);
  return {
    totales: [
      totalEntero('lineas', 'Líneas', vigentes.length),
      totalDinero('total', 'Total', totalDe(vigentes)),
      totalEntero('lineasAnuladas', 'Líneas anuladas', anuladas.length),
      totalDinero('totalAnulado', 'Total anulado sin descargar', totalDe(anuladas)),
    ],
    secciones: [
      {
        clave: 'lineas',
        titulo: 'Bienes vendidos sin descarga',
        columnas: COLUMNAS_SIN_DESCARGA,
        filas: listables(vigentes, verControl).map(filaSinDescarga),
      },
      seccionDeAnuladas(listables(anuladas, verControl)),
    ],
    notas: notasDeControl(verControl),
  };
}
