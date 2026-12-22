import type { CeldaDeReporte, ColumnaDeReporte, FilaDeReporte, SeccionDeReporte } from '../../servicios/reportes.api';

export type TonoDeFila = 'normal' | 'aviso' | 'subtotal' | 'total';

export interface FilaDeVista {
  celdas: FilaDeReporte;
  tono: TonoDeFila;
  /** El nombre de una fila de total («Totales», «Total de lo que usted ve»); va en la primera columna. */
  rotulo?: string;
}

/** Las filas que piden atención: lo recibido tras el cierre que pasa del umbral y la pérdida sin acta. */
const COLUMNAS_DE_AVISO = ['pasaElUmbral', 'sinActa'];

const tonoDe = (fila: FilaDeReporte): TonoDeFila =>
  COLUMNAS_DE_AVISO.some((clave) => fila[clave] === 'Sí') ? 'aviso' : 'normal';

export type TablaConTotales = Pick<SeccionDeReporte, 'filas' | 'totales' | 'rotuloDeTotales' | 'subtotales'>;

/** Las filas con cada subtotal después de la última de su grupo y, al final, el total. */
export function filasDeVista({ filas, totales, rotuloDeTotales, subtotales }: TablaConTotales): FilaDeVista[] {
  const detalle = filas.flatMap((celdas, i): FilaDeVista[] => {
    const fila: FilaDeVista = { celdas, tono: tonoDe(celdas) };
    const por = subtotales?.por;
    if (!por || filas[i + 1]?.[por] === celdas[por]) return [fila];
    const delGrupo = subtotales.filas.filter((subtotal) => subtotal[por] === celdas[por]);
    return [fila, ...delGrupo.map((subtotal): FilaDeVista => ({ celdas: subtotal, tono: 'subtotal' }))];
  });
  if (!totales || filas.length === 0) return detalle;
  return [...detalle, { celdas: totales, tono: 'total', rotulo: rotuloDeTotales ?? 'Totales' }];
}

/** Cómo empiezan las notas que dicen qué falta o qué revisar; las demás explican cómo leer las cifras. */
const INICIOS_DE_AVISO = [
  'Solo incluye',
  'No se calcula',
  'No incluye',
  'Hay pérdidas',
  'Ya cerrados',
  'Ya trasladados',
  'Sin presupuesto',
  'Sin precio',
  'Sin Ventas',
];

/** Los avisos van antes de la tabla (cambian lo que se puede concluir de ella); las explicaciones, después. */
export function repartirNotas(notas: string[]): { avisos: string[]; explicaciones: string[] } {
  const esAviso = (nota: string): boolean => INICIOS_DE_AVISO.some((inicio) => nota.startsWith(inicio));
  return { avisos: notas.filter(esAviso), explicaciones: notas.filter((nota) => !esAviso(nota)) };
}

/** Las marcas de una celda («Sin cosecha», «Pérdida total», «Costo provisional»…), que se ven como etiquetas. */
export const marcasDe = (celda: CeldaDeReporte | undefined): string[] =>
  String(celda ?? '')
    .split('; ')
    .filter((marca) => marca !== '');

export const esColumnaDeMarcas = ({ clave }: ColumnaDeReporte): boolean => clave === 'marca';

export const esColumnaNumerica = ({ tipo }: ColumnaDeReporte): boolean =>
  tipo === 'dinero' || tipo === 'cantidad' || tipo === 'entero';
