import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CifraDeCartera, TablaDeCartera } from '../reportes-de-cartera/tabla-de-cartera';

/** Un reporte listo para dibujar: varias secciones, cada una con sus columnas. Sirve a pantalla y a papel. */
export interface VistaDeReporte {
  titulo: string;
  /** Lo que identifica el reporte en papel: período o fecha y filtros. */
  lineas: string[];
  parcial: boolean;
  avisos: string[];
  totales: CifraDeCartera[];
  secciones: { titulo: string; tabla: TablaDeCartera; notas?: string[] }[];
  /** Qué decir si no hay filas, cuando «pruebe otros filtros» no aplica. */
  sinDatos?: { titulo: string; descripcion: string };
}

export const seccionDe = (
  titulo: string,
  columnas: TablaDeCartera['columnas'],
  filas: TablaDeCartera['secciones'][number]['filas'],
): VistaDeReporte['secciones'][number] => ({
  titulo,
  tabla: { lineas: [], avisos: [], totales: [], columnas, secciones: [{ titulo: null, filas }], resumenes: [] },
});

export const lineaDelPeriodo = (desde: string | null, hasta: string): string =>
  desde ? `Del ${formatearFecha(desde)} al ${formatearFecha(hasta)}` : `Al ${formatearFecha(hasta)}`;
