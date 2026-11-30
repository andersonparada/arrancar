import type { VistaDelKardex } from '../dto/documento.dto.js';

/** Cómo se muestra y se escribe en Excel una columna de un reporte. */
export type TipoDeColumnaDeReporte = 'texto' | 'fecha' | 'cantidad' | 'costo' | 'dinero' | 'entero';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumnaDeReporte;
  /** Montos y costos: sin `costos.ver` el servidor no los manda. */
  sensible: boolean;
}

/** Cantidades y dineros viajan como texto con sus decimales; los conteos, como número. */
export type Celda = string | number | null;

/** Una fila del reporte: de detalle o de totales; `grupo` la ubica en un bloque (clase de la SAT, causa, tipo...). */
export interface FilaDeReporte {
  grupo: string | null;
  esTotal: boolean;
  celdas: Record<string, Celda>;
}

export interface LineaDeEncabezado {
  etiqueta: string;
  valor: string;
}

/**
 * Un reporte armado, listo para mostrar, imprimir o llevar a Excel. Todos los reportes de Inventarios (§13) tienen esta
 * forma, así que la pantalla y la exportación son una sola.
 */
export interface ReporteDto {
  clave: string;
  titulo: string;
  encabezado: LineaDeEncabezado[];
  avisos: string[];
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  /** Espacios para firmar al imprimir (el Libro de inventarios: comerciante y contador). */
  firmas: string[];
}

export const columnaDe = (clave: string, titulo: string, tipo: TipoDeColumnaDeReporte): ColumnaDeReporte => ({
  clave,
  titulo,
  tipo,
  sensible: false,
});

/** Una columna de montos o costos: sin `costos.ver` no se manda. */
export const columnaSensible = (clave: string, titulo: string, tipo: TipoDeColumnaDeReporte): ColumnaDeReporte => ({
  ...columnaDe(clave, titulo, tipo),
  sensible: true,
});

export const filaDe = (celdas: Record<string, Celda>, grupo: string | null = null): FilaDeReporte => ({
  grupo,
  esTotal: false,
  celdas,
});

export const filaDeTotales = (celdas: Record<string, Celda>, grupo: string | null = null): FilaDeReporte => ({
  grupo,
  esTotal: true,
  celdas,
});

/** El aviso de quien no ve todas las bodegas (§13): lo que sale es solo de las suyas. */
export const AVISO_DE_BODEGAS_ASIGNADAS = 'Solo las bodegas asignadas.';

/** Sin `costos.ver`, el reporte no lleva ninguna columna con montos (se quitan aquí, no en el cliente). */
export function reporteSegunLaVista(reporte: ReporteDto, vista: VistaDelKardex): ReporteDto {
  if (vista.verCostos) return reporte;
  const ocultas = new Set(reporte.columnas.filter((columna) => columna.sensible).map((columna) => columna.clave));
  return {
    ...reporte,
    columnas: reporte.columnas.filter((columna) => !ocultas.has(columna.clave)),
    filas: reporte.filas.map((fila) => ({
      ...fila,
      celdas: Object.fromEntries(Object.entries(fila.celdas).filter(([clave]) => !ocultas.has(clave))),
    })),
  };
}

/** Los avisos de todo reporte según lo que ve quien lo pide, antes de los propios del reporte. */
export const avisosSegunLaVista = (vista: VistaDelKardex, propios: string[] = []): string[] =>
  vista.veTodasLasBodegas ? propios : [AVISO_DE_BODEGAS_ASIGNADAS, ...propios];
