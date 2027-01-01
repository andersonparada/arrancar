import {
  celdasDeMontos,
  celdasDeRendimiento,
  columnasDeMontos,
  columnasDeRendimiento,
} from './columnas-de-rendimiento.js';
import type { Tolerancias } from '../aprovechamiento.js';
import { gruposDeLotes, seccionDeLoQueSalio, seccionDePromedios } from './productos-del-rendimiento.js';
import { danadoEnPalabras } from './danado-en-palabras.js';
import { notasDelRendimiento } from './notas-del-rendimiento.js';
import { rendimientoDe, type LoteRendido } from './rendimiento-de-lote.js';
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
  /** Las mismas con que se pregunta qué pasó al anotar el lote; vacías, las de fábrica. */
  tolerancias: Tolerancias;
}

const filaDeLote = (lote: LoteRendido, { verCostos, tolerancias }: VistaDeRendimiento): FilaDeReporte => ({
  ...{ receta: lote.receta, lote: lote.numero, fecha: lote.fecha, ordenId: lote.ordenId },
  ...celdasDeRendimiento(rendimientoDe([lote]), tolerancias),
  ...celdasDeMontos(lote.productos, verCostos),
  // No es una columna: la tarjeta del lote lo dice junto a lo que salió.
  danado: danadoEnPalabras(lote),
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
  return {
    columnas,
    filas,
    totales: totalesDeDinero(columnas, filas),
    secciones,
    notas: notasDelRendimiento(datos, vista),
  };
}
