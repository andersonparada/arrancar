import { APROVECHADO, type Rendimiento } from './rendimiento-de-lote.js';
import {
  cantidad,
  columna,
  comoCantidad,
  comoDinero,
  dinero,
  type ColumnaDeReporte,
  type FilaDeReporte,
} from './reporte.js';

/** Con una cifra decimal lo aprovechado y con dos la materia por unidad, como en la ficha del lote. */
const redondeo = (valor: number | null, medida: string): number | null =>
  valor === null ? null : Number(valor.toFixed(medida === APROVECHADO ? 1 : 2));

/** Las columnas de lo que entró y rindió; salida y merma solo si algo se pesa entero. */
export const columnasDeRendimiento = (conPeso: boolean): ColumnaDeReporte[] => [
  cantidad('entro', 'Entró'),
  ...(conPeso ? [cantidad('salio', 'Salió'), cantidad('merma', 'Merma')] : []),
  columna('unidad', 'Unidad'),
  cantidad('real', 'Rindió'),
  cantidad('normal', 'Lo normal'),
  cantidad('diferencia', 'Diferencia'),
  columna('medida', 'Medido en'),
];

export function celdasDeRendimiento(rendido: Rendimiento): FilaDeReporte {
  const { entro, salio, merma, unidad, medida } = rendido;
  const real = redondeo(rendido.real, medida);
  const normal = redondeo(rendido.normal, medida);
  const texto = (valor: number | null) => (valor === null ? null : String(valor));
  const diezmilesimas = (valor: number | null) => (valor === null ? null : comoCantidad(valor));
  return {
    ...{ unidad, medida, entro: comoCantidad(entro), salio: diezmilesimas(salio), merma: diezmilesimas(merma) },
    ...{ real: texto(real), normal: texto(normal) },
    diferencia: real === null || normal === null ? null : String(redondeo(real - normal, medida)),
  };
}

export const columnasDeMontos = (verCostos: boolean): ColumnaDeReporte[] =>
  verCostos ? [dinero('costo', 'Costo'), dinero('venta', 'Venta esperada')] : [];

/** Sin permiso de costos no viaja ningún monto. */
export const celdasDeMontos = (
  montos: readonly { costoCentavos: number; ventaCentavos: number }[],
  verCostos: boolean,
): FilaDeReporte =>
  verCostos
    ? {
        costo: comoDinero(montos.reduce((total, uno) => total + uno.costoCentavos, 0)),
        venta: comoDinero(montos.reduce((total, uno) => total + uno.ventaCentavos, 0)),
      }
    : {};
