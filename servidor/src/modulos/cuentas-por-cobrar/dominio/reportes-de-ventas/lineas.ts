import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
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
} from './reporte.js';

/** Suma cantidades `numeric(14,4)` sin coma flotante. */
const DIEZ_MILESIMAS = 10_000;
const cantidadDe = (lineas: readonly LineaLeida[]) =>
  String(suma(lineas, (l) => Math.round(Number(l.cantidad) * DIEZ_MILESIMAS)) / DIEZ_MILESIMAS);

function filaDeProducto(producto: string, lineas: LineaLeida[], verCostos: boolean): FilaDeReporte {
  const ingreso = suma(lineas, (l) => l.totalCentavos);
  const base = { producto, cantidad: cantidadDe(lineas), ingreso: deCentavos(ingreso) };
  if (!verCostos) return base;
  const sinCosto = lineas.some((l) => l.costoCentavos === null);
  const costo = suma(lineas, (l) => l.costoCentavos ?? 0);
  return {
    ...base,
    costo: sinCosto ? null : deCentavos(costo),
    margen: sinCosto ? null : deCentavos(ingreso - costo),
  };
}

const columnasDeProducto = (verCostos: boolean) => [
  texto('producto', 'Producto'),
  texto('cantidad', 'Cantidad'),
  dinero('ingreso', 'Ingreso'),
  ...(verCostos ? [dinero('costo', 'Costo'), dinero('margen', 'Margen')] : []),
];

/** «Ventas por producto»: cantidad e ingreso; costo y margen solo con permiso (§15.1). */
export function armarVentasPorProducto(lineas: readonly LineaLeida[], verCostos: boolean): CuerpoDeReporte {
  const grupos = agrupar(lineas, (l) => l.producto).sort(([a], [b]) => a.localeCompare(b));
  const sinCosto = verCostos && lineas.some((l) => l.costoCentavos === null);
  return {
    totales: [
      totalDinero(
        'ingreso',
        'Ingreso',
        suma(lineas, (l) => l.totalCentavos),
      ),
    ],
    notas: sinCosto ? ['Los productos con líneas sin costo registrado no muestran costo ni margen.'] : [],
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

/** «Ventas de bienes sin descarga»: lo vendido que no salió de Inventarios (§24.2). No se puede apagar. */
export function armarVentasSinDescarga(lineas: readonly LineaLeida[]): CuerpoDeReporte {
  return {
    totales: [
      totalEntero('lineas', 'Líneas', lineas.length),
      totalDinero(
        'total',
        'Total',
        suma(lineas, (l) => l.totalCentavos),
      ),
    ],
    secciones: [
      {
        clave: 'lineas',
        titulo: 'Bienes vendidos sin descarga',
        columnas: COLUMNAS_SIN_DESCARGA,
        filas: lineas.map((l) => ({
          fecha: l.fecha,
          numero: l.numero,
          caja: l.caja,
          vendedor: l.vendedor,
          producto: l.producto,
          cantidad: l.cantidad,
          descarga: DESCARGAS[l.estadoDeDescarga] ?? l.estadoDeDescarga,
          total: deCentavos(l.totalCentavos),
        })),
      },
    ],
  };
}
