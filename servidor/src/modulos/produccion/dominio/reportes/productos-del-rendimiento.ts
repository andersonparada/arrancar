import { agruparPor } from '../../../core/compartido/dominio/agrupar.js';
import { enFrase, unidadEnPlural } from '../../../core/compartido/dominio/unidades-en-frase.js';
import { celdasDeMontos, columnasDeMontos } from './columnas-de-rendimiento.js';
import { APROVECHADO, medidaDe, rendimientoDe, type LoteRendido, type ProductoRendido } from './rendimiento-de-lote.js';
import {
  cantidad,
  columna,
  comoCantidad,
  comoDinero,
  dinero,
  totalesDeDinero,
  type ColumnaDeReporte,
  type FilaDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

const DIEZMILESIMAS = 10_000;

const seccion = (
  { clave, titulo }: { clave: string; titulo: string },
  columnas: ColumnaDeReporte[],
  filas: FilaDeReporte[],
): SeccionDeReporte => ({ clave, titulo, columnas, filas, totales: totalesDeDinero(columnas, filas) });

const porUnidad = (centavos: number, salio: number) => comoDinero(Math.round((centavos * DIEZMILESIMAS) / salio));

function filaDeLoQueSalio(lote: LoteRendido, producto: ProductoRendido, verCostos: boolean): FilaDeReporte {
  const { nombre, unidad, buena, danada, costoCentavos } = producto;
  return {
    ...{ ordenId: lote.ordenId, producto: nombre, lote: lote.numero, fecha: lote.fecha, receta: lote.receta, unidad },
    ...{ buenos: comoCantidad(buena), danados: comoCantidad(danada) },
    ...celdasDeMontos([producto], verCostos),
    ...(verCostos && { unitario: porUnidad(costoCentavos, buena + danada) }),
  };
}

/** Lo que salió de cada lote, producto por producto. */
export function seccionDeLoQueSalio(lotes: readonly LoteRendido[], verCostos: boolean): SeccionDeReporte {
  const columnas = [
    ...[columna('producto', 'Producto'), columna('receta', 'Receta'), columna('lote', 'Lote', 'entero')],
    ...[columna('fecha', 'Fecha', 'fecha'), cantidad('buenos', 'Salió bien'), cantidad('danados', 'Con daño')],
    columna('unidad', 'Unidad'),
    ...columnasDeMontos(verCostos),
    ...(verCostos ? [columna('unitario', 'Costo por unidad', 'dinero')] : []),
  ];
  const filas = lotes.flatMap((lote) => lote.productos.map((uno) => filaDeLoQueSalio(lote, uno, verCostos)));
  const totales = totalesDeDinero(columnas, filas);
  // El costo por unidad no se suma.
  if (totales) delete totales.unitario;
  return { clave: 'salidas', titulo: 'Lo que salió de cada lote', columnas, filas, totales };
}

/** Un producto en los lotes de una receta que se miden igual; el promedio cuenta también los lotes sin él. */
function filaDePromedio(
  delGrupo: readonly LoteRendido[],
  suyos: readonly ProductoRendido[],
  verCostos: boolean,
): FilaDeReporte {
  const { nombre, unidad } = suyos[0]!;
  const salio = suyos.reduce((total, p) => total + p.buena + p.danada, 0);
  const libras = suyos.reduce((total, p) => total + (p.libras ?? 0), 0);
  const { entro, unidad: deEntrada, medida } = rendimientoDe(delGrupo);
  const enPeso = medida === APROVECHADO;
  const rinde = enPeso ? ((libras * 100) / entro).toFixed(2) : (entro / salio).toFixed(2);
  return {
    ...{ producto: nombre, receta: delGrupo[0]!.receta, salio: comoCantidad(salio), unidad },
    rinde: String(Number(rinde)),
    medida: enPeso ? '% de lo que entró' : `${unidadEnPlural(deEntrada)} por ${enFrase(unidad)}`,
    ...celdasDeMontos(suyos, verCostos),
    ...(verCostos && {
      unitario: porUnidad(
        suyos.reduce((t, p) => t + p.costoCentavos, 0),
        salio,
      ),
    }),
  };
}

/** Los lotes con algo que salió, juntos los de la misma receta que se miden igual. */
export const gruposDeLotes = (lotes: readonly LoteRendido[]): LoteRendido[][] => [
  ...agruparPor(
    lotes.filter((lote) => lote.productos.length > 0),
    (lote) => `${lote.recetaId} ${medidaDe(lote)}`,
  ).values(),
];

export function seccionDePromedios(lotes: readonly LoteRendido[], verCostos: boolean): SeccionDeReporte {
  const filas = gruposDeLotes(lotes).flatMap((grupo) => {
    const porArticulo = agruparPor(
      grupo.flatMap((lote) => lote.productos),
      (producto) => producto.articuloId,
    );
    return [...porArticulo.values()].map((suyos) => filaDePromedio(grupo, suyos, verCostos));
  });
  const columnas = [
    ...[columna('producto', 'Producto'), columna('receta', 'Receta'), cantidad('salio', 'Salió')],
    ...[columna('unidad', 'Unidad'), cantidad('rinde', 'Promedio'), columna('medida', 'Medido en')],
    ...columnasDeMontos(verCostos),
    ...(verCostos ? [dinero('unitario', 'Costo por unidad')] : []),
  ];
  const armada = seccion({ clave: 'productos', titulo: 'Promedio de cada producto' }, columnas, filas);
  if (armada.totales) delete armada.totales.unitario;
  return armada;
}
