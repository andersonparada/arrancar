import type { AccesoAlOrigen } from './asignacion.dto.js';

/** Cómo se muestra y se exporta una columna: el dinero sale como texto con dos decimales y la cantidad con sus decimales. */
export type TipoDeColumna = 'texto' | 'entero' | 'dinero' | 'cantidad' | 'fecha';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type CeldaDeReporte = string | number | null;

/** Una fila del reporte: una celda por cada columna, por su clave. */
export type FilaDeReporte = Record<string, CeldaDeReporte>;

/** El período que se pide; siempre `AAAA-MM-DD`. Los reportes «al corte» solo usan `hasta`. */
export interface FiltroDeReporte {
  desde: string;
  hasta: string;
  /** Solo en los reportes que lo admiten (la rentabilidad): todo el reporte es de ese ciclo. */
  cicloId?: string;
}

/** El ciclo por el que se filtró, para decirlo en la pantalla, en el papel y en el Excel. */
export interface CicloDelReporte {
  id: string;
  nombre: string;
}

/** Las filas de subtotal de una sección: cada una va después de la última fila con su mismo valor en la columna `por`. */
export interface SubtotalesDeSeccion {
  por: string;
  filas: FilaDeReporte[];
}

/** Una parte del reporte con sus propias columnas, que **no se suma** a los totales del reporte. */
export interface SeccionDeReporte {
  clave: string;
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  notas: string[];
  /** La suma de las columnas que la sección totaliza; `null` si no totaliza ninguna o no tiene filas. */
  totales: FilaDeReporte | null;
  /** Cómo se llama la fila de totales cuando no es «Totales». */
  rotuloDeTotales?: string;
  /** Subtotales intermedios (por ciclo en la rentabilidad por parcela); ya están incluidos en `totales`. */
  subtotales?: SubtotalesDeSeccion;
}

/** El nombre y el NIT que encabezan el reporte. */
export interface EmpresaDelReporte {
  nombre: string;
  nit: string | null;
}

/** Un reporte de la sección Reportes (`docs/modulos/diseno-cultivos.md` §13), listo para mostrar o exportar. */
export interface ReporteTabular {
  clave: string;
  titulo: string;
  empresa: EmpresaDelReporte;
  desde: string;
  hasta: string;
  /** Falta si el reporte es de todos los ciclos. */
  ciclo?: CicloDelReporte;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  /** La suma de las columnas de dinero que se suman; `null` si el reporte no suma nada. */
  totales: FilaDeReporte | null;
  secciones: SeccionDeReporte[];
  /** Aclaraciones para quien lee el reporte (qué cuenta, qué no, y desde dónde se ve). */
  notas: string[];
}

/** El archivo que se descarga: su nombre y su contenido. */
export interface ArchivoDeReporte {
  nombre: string;
  contenido: Buffer;
}

/** Lo que el usuario puede ver además de lo que su rol le deja: define columnas y avisos de alcance. */
export interface VistaDeReporte {
  verCostos: boolean;
  veTodasLasBodegas: boolean;
  veTodasLasCajas: boolean;
  /** Ventas y cobros: apagado solo hay rentabilidad estimada; sin su `.ver` no se muestran sus documentos. */
  ventas: AccesoAlOrigen;
  /** Lo que ofrece la parte «sin asignar»: el Libro de compras y Bancos, activos y con su `.ver`. */
  libro: AccesoAlOrigen;
  bancos: AccesoAlOrigen;
}
