import {
  celdasDeMontos,
  celdasDeRendimiento,
  columnasDeMontos,
  columnasDeRendimiento,
} from './columnas-de-rendimiento.js';
import type { Tolerancias } from '../aprovechamiento.js';
import { gruposDeLotes, seccionDeLoQueSalio, seccionDePromedios } from './productos-del-rendimiento.js';
import { APROVECHADO, medidaDe, rendimientoDe, SE_PERDIO_TODO, type LoteRendido } from './rendimiento-de-lote.js';
import {
  columna,
  totalesDeDinero,
  type ColumnaDeReporte,
  type CuerpoDeReporte,
  type FilaDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

export interface DatosDeRendimiento {
  lotes: readonly LoteRendido[];
  /** Hay cambios de costo de esos lotes que todavía no se han puesto al día. */
  hayPendiente: boolean;
}

export interface VistaDeRendimiento {
  verCostos: boolean;
  /** Las mismas con que se pregunta qué pasó al anotar el lote. */
  tolerancias: Tolerancias;
}

const filaDeLote = (lote: LoteRendido, { verCostos, tolerancias }: VistaDeRendimiento): FilaDeReporte => ({
  ...{ receta: lote.receta, lote: lote.numero, fecha: lote.fecha, ordenId: lote.ordenId },
  ...celdasDeRendimiento(rendimientoDe([lote]), tolerancias),
  ...celdasDeMontos(lote.productos, verCostos),
});

function seccionPorReceta(
  lotes: readonly LoteRendido[],
  columnas: ColumnaDeReporte[],
  { verCostos, tolerancias }: VistaDeRendimiento,
): SeccionDeReporte {
  const filas = gruposDeLotes(lotes).map((grupo) => ({
    ...{ receta: grupo[0]!.receta, lotes: grupo.length },
    ...celdasDeRendimiento(rendimientoDe(grupo), tolerancias),
    ...celdasDeMontos(
      grupo.flatMap((lote) => lote.productos),
      verCostos,
    ),
  }));
  const propias = [columna('receta', 'Receta'), columna('lotes', 'Lotes', 'entero'), ...columnas];
  const totales = totalesDeDinero(propias, filas);
  return { clave: 'recetas', titulo: 'Por receta', columnas: propias, filas, totales };
}

/** De qué artículo falta la conversión, para quien quiera ver lo que rindieron esos lotes. */
function notasSinConversion(lotes: readonly LoteRendido[]): string[] {
  const faltan = lotes.flatMap(({ principal }) => (principal?.salio === null ? [principal] : []));
  const notas = faltan.map(
    ({ nombre, unidad }) =>
      `Hay lotes sin «Rindió» y fuera de su promedio: «${nombre}» ya no tiene la conversión de ${unidad}. ` +
      'Agréguela en la ficha del artículo.',
  );
  return [...new Set(notas)];
}

function notasDe({ lotes, hayPendiente }: DatosDeRendimiento, verCostos: boolean): string[] {
  const medidas = new Set(lotes.map(medidaDe));
  const porUnidad = [...medidas].some((medida) => medida !== APROVECHADO && medida !== SE_PERDIO_TODO);
  return [
    'Salen los lotes de recetas que dan varios productos. Los anulados no cuentan.',
    ...(medidas.has(APROVECHADO)
      ? ['En «% aprovechado», más es mejor. La merma es lo que entró menos lo que salió.']
      : []),
    ...(porUnidad
      ? ['En lo que se mide «por» unidad (litros por libra), menos es mejor. No se suman litros con libras.']
      : []),
    ...notasSinConversion(lotes),
    ...(medidas.has(SE_PERDIO_TODO) ? ['Los lotes en que se perdió todo no entran en los promedios.'] : []),
    ...(verCostos ? ['«Venta esperada»: al precio del día del lote, con el que se repartió el costo.'] : []),
    ...(verCostos && hayPendiente
      ? ['Hay cambios de costo por poner al día: aquí sale lo que hoy cuesta cada lote, sin ellos.']
      : []),
  ];
}

/** Lo que entró, lo que salió y lo normal contra lo real: por lote, por receta y por producto. */
export function armarRendimiento(datos: DatosDeRendimiento, vista: VistaDeRendimiento): CuerpoDeReporte {
  const { lotes } = datos;
  const { verCostos } = vista;
  const deCifras = [...columnasDeRendimiento(lotes.some((lote) => lote.pesos)), ...columnasDeMontos(verCostos)];
  const columnas = [
    ...[columna('receta', 'Receta'), columna('lote', 'Lote', 'entero'), columna('fecha', 'Fecha', 'fecha')],
    ...deCifras,
  ];
  const filas = lotes.map((lote) => filaDeLote(lote, vista));
  const secciones = lotes.length
    ? [
        seccionDeLoQueSalio(lotes, verCostos),
        seccionPorReceta(lotes, deCifras, vista),
        seccionDePromedios(lotes, verCostos),
      ]
    : [];
  return { columnas, filas, totales: totalesDeDinero(columnas, filas), secciones, notas: notasDe(datos, verCostos) };
}
