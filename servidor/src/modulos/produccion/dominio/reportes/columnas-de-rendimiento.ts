import type { Tolerancias } from '../aprovechamiento.js';
import { unidadEnPlural } from '../../../core/compartido/dominio/unidades-en-frase.js';
import { diferenciaEnPalabras, resultadoDe, type Resultado } from './juicio-de-rendimiento.js';
import { SE_PERDIO_TODO, type Rendimiento } from './rendimiento-de-lote.js';
import {
  cantidad,
  columna,
  comoCantidad,
  comoDinero,
  dinero,
  type ColumnaDeReporte,
  type FilaDeReporte,
} from './reporte.js';

/** Con dos cifras decimales, como en la ficha del lote: 94.79 % no puede salir 94.80 % en el reporte. */
const redondeo = (valor: number | null): number | null => (valor === null ? null : Number(valor.toFixed(2)));

const RESULTADOS: Record<Resultado, string> = {
  menos: 'Rindió menos de lo normal',
  un_poco_menos: 'Rindió un poco menos',
  igual: 'Lo normal',
  mas: 'Rindió más de lo normal',
  mucho_mas: 'Rindió más de lo normal',
};

/** Lo primero, si rindió menos y cuánto; salida y merma solo si algo se pesa entero. */
export const columnasDeRendimiento = (conPeso: boolean): ColumnaDeReporte[] => [
  columna('resultado', 'Resultado'),
  cantidad('real', 'Rindió'),
  cantidad('normal', 'Lo normal'),
  columna('diferencia', 'Diferencia'),
  columna('medida', 'Medido en'),
  cantidad('entro', 'Entró'),
  ...(conPeso ? [cantidad('salio', 'Salió'), cantidad('merma', 'Merma')] : []),
  columna('unidad', 'Unidad'),
];

/** `semaforo` y `sinJuicio` no son columnas: la pantalla sabe qué resaltar y qué falta sin juzgar las cifras. */
function celdasDeResultado(rendido: Rendimiento, tolerancias: Tolerancias): FilaDeReporte {
  if (rendido.medida === SE_PERDIO_TODO) return { resultado: SE_PERDIO_TODO, semaforo: 'perdido' };
  const resultado = resultadoDe(rendido, tolerancias);
  return { resultado: resultado && RESULTADOS[resultado], semaforo: resultado, sinJuicio: rendido.sinJuicio };
}

export function celdasDeRendimiento(rendido: Rendimiento, tolerancias: Tolerancias): FilaDeReporte {
  const { entro, salio, merma, unidad, medida } = rendido;
  const real = redondeo(rendido.real);
  const normal = redondeo(rendido.normal);
  const texto = (valor: number | null) => (valor === null ? null : String(valor));
  const diezmilesimas = (valor: number | null) => (valor === null ? null : comoCantidad(valor));
  return {
    ...celdasDeResultado(rendido, tolerancias),
    ...{ unidad: unidadEnPlural(unidad), medida, entro: comoCantidad(entro) },
    ...{ salio: diezmilesimas(salio), merma: diezmilesimas(merma) },
    ...{ real: texto(real), normal: texto(normal) },
    diferencia: diferenciaEnPalabras(rendido),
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
