import { ANCHO_UTIL, MARGEN } from '../../../core/impresion/pdf/hoja-con-folio.js';
import { fechaParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { ColumnaDeTabla } from '../../../core/impresion/pdf/tabla-del-pdf.js';
import {
  COLUMNAS_DEL_LIBRO,
  esCampoDeTexto,
  textoDelCampo,
  type CampoDelLibro,
} from '../../dominio/libro/columnas-del-libro.js';
import type { FilaDelLibro, MontosDelLibro } from '../../dominio/libro/fila-del-libro.js';
import type { TipoDeLibro } from '../../dominio/libro/tipo-de-libro.js';

const ANCHO_DE_TEXTO: Partial<Record<CampoDelLibro, number>> = {
  numeroDeFila: 24,
  fecha: 46,
  tipoDte: 28,
  serie: 40,
  numero: 60,
  nit: 52,
};
const MAXIMO_DE_TEXTO: Partial<Record<CampoDelLibro, number>> = { serie: 40, numero: 40, nit: 40 };
/** Identifican el documento: en un libro legal no pueden salir incompletos. */
const SIN_RECORTAR: readonly CampoDelLibro[] = ['serie', 'numero', 'nit'];
const ANCHO_DE_DINERO: Record<TipoDeLibro, number> = { general: 56, de_ingresos: 80, primario_pecuario: 64 };

export type ColumnaDeLaTabla = ColumnaDeTabla<FilaDelLibro, MontosDelLibro>;

function columnaDe(campo: CampoDelLibro, titulo: string, lugar: { x: number; ancho: number }): ColumnaDeLaTabla {
  const base = { titulo, ...lugar };
  if (campo === 'nombre') return { ...base, etiqueta: true, texto: (fila) => textoDelCampo(fila, campo) };
  if (campo === 'fecha') return { ...base, alinear: 'left', texto: (fila) => fechaParaElPdf(fila.fecha) };
  if (!esCampoDeTexto(campo)) return { ...base, monto: (origen) => origen[campo] };
  const maximo = MAXIMO_DE_TEXTO[campo];
  const alinear = campo === 'numeroDeFila' ? 'right' : 'left';
  const limites = { ...(maximo ? { maximo } : {}), completo: SIN_RECORTAR.includes(campo) };
  return { ...base, alinear, ...limites, texto: (fila) => textoDelCampo(fila, campo) };
}

/** Reparte el ancho útil: columnas fijas, dinero parejo y el nombre del cliente con lo que sobra. */
export function columnasDeLaTabla(tipo: TipoDeLibro): ColumnaDeLaTabla[] {
  const columnas = COLUMNAS_DEL_LIBRO[tipo];
  const anchoFijo = (campo: CampoDelLibro) =>
    esCampoDeTexto(campo) ? (ANCHO_DE_TEXTO[campo] ?? 0) : ANCHO_DE_DINERO[tipo];
  const fijos = columnas.reduce((suma, c) => suma + anchoFijo(c.campo), 0);
  let x = MARGEN;
  return columnas.map(({ titulo, campo }) => {
    const ancho = campo === 'nombre' ? ANCHO_UTIL - fijos : anchoFijo(campo);
    const columna = columnaDe(campo, titulo, { x, ancho });
    x += ancho;
    return columna;
  });
}
