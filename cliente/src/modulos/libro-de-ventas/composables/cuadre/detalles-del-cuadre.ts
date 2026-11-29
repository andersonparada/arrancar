import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CuadreConLaSat, DocumentoSinDte, DteConDocumento, DteDelCuadre } from '../../servicios/cuadre.api';
import { SECCIONES_DEL_CUADRE } from '../../textos-del-cuadre';
import { opcionesDePeriodo, type OpcionDeFiltro } from '../documentos/filtros-de-documentos';

/** «FACT A-12»: el código SAT (o el tipo) con la serie y el número. */
export function tituloDelDte(dte: { tipoDte: string | null; serie: string | null; numero: string }): string {
  const numero = dte.serie ? `${dte.serie}-${dte.numero}` : dte.numero;
  return dte.tipoDte ? `${dte.tipoDte} ${numero}` : numero;
}

export function detallesDeDte(dte: DteDelCuadre): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(dte.fechaEmision) },
    { etiqueta: 'Total', valor: formatearMonto(dte.total) },
    { etiqueta: 'IVA', valor: formatearMonto(dte.iva) },
    { etiqueta: 'Estado en la bandeja', valor: dte.estado === 'descartado' ? 'Descartado' : 'Pendiente' },
  ];
}

/** Lo que dice la SAT y lo que dice el libro, lado a lado. */
export function detallesDeMontos(dte: DteConDocumento): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Total según la SAT', valor: formatearMonto(dte.total) },
    { etiqueta: 'Total en el libro', valor: formatearMonto(dte.totalDelLibro) },
    { etiqueta: 'IVA según la SAT', valor: formatearMonto(dte.iva) },
    { etiqueta: 'IVA en el libro', valor: formatearMonto(dte.ivaDelLibro) },
  ];
}

export function detallesDeAnulado(dte: DteConDocumento): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(dte.fechaEmision) },
    { etiqueta: 'Total', valor: formatearMonto(dte.total) },
    { etiqueta: 'Anulado en la SAT', valor: dte.anuladoEnLaSatEl ? formatearFecha(dte.anuladoEnLaSatEl) : 'Sin fecha' },
  ];
}

export function detallesDeSinDte(documento: DocumentoSinDte): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(documento.fechaEmision) },
    { etiqueta: 'Total', valor: formatearMonto(documento.total) },
    { etiqueta: 'IVA', valor: formatearMonto(documento.iva) },
  ];
}

export interface ConteoDeLista {
  clave: keyof typeof SECCIONES_DEL_CUADRE;
  titulo: string;
  total: number;
}

/** Cuántas diferencias hay en cada lista, para el resumen de arriba. */
export function conteosDelCuadre(cuadre: CuadreConLaSat): ConteoDeLista[] {
  const claves = Object.keys(SECCIONES_DEL_CUADRE) as ConteoDeLista['clave'][];
  return claves.map((clave) => ({ clave, titulo: SECCIONES_DEL_CUADRE[clave].titulo, total: cuadre[clave].total }));
}

/** Los meses que se pueden cuadrar (sin la opción «todos los períodos»). */
export const opcionesDePeriodoDelCuadre = (hoy: Date, actual: string): OpcionDeFiltro<string>[] =>
  opcionesDePeriodo(hoy, actual).filter((opcion) => opcion.valor !== '');

/** Cuántas filas más hay en el servidor de las que se muestran; 0 si se ven todas. */
export const filasOcultas = (mostradas: number, total: number): number => Math.max(0, total - mostradas);
