import { avisoDeFolios, foliosRestantes, type Habilitacion } from '../../dominio/impresion/habilitacion-de-folios.js';
import { LIBROS, NOMBRE_LEGAL_DEL_LIBRO, type Libro, type ModoDeImpresion } from '../../dominio/impresion/libros.js';
import type { FoliosDelLibro, Impresion } from '../puertos/puertos-de-impresion.js';

export interface ImpresionDto {
  id: string;
  libro: Libro;
  nombreDelLibro: string;
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  modo: ModoDeImpresion;
  folioDesde: number;
  folioHasta: number;
  paginas: number;
  resolucionDeHabilitacion: string | null;
  tieneAnexo: boolean;
  anulada: boolean;
  anuladaEn: string | null;
  motivo: string | null;
  tieneConstancia: boolean;
  creadoEn: string;
  creadoPor: string | null;
}

/** Los folios de un libro: el siguiente que se usará, la habilitación vigente y cuántos quedan en ella. */
export interface FoliosDto {
  libro: Libro;
  nombreDelLibro: string;
  ultimoFolio: number;
  siguienteFolio: number;
  habilitacion: Habilitacion | null;
  /** Nulo si la empresa no registró la habilitación (entonces no se revisa). */
  foliosRestantes: number | null;
  /** Cuando quedan menos de 20 folios habilitados. */
  aviso: string | null;
}

export interface ListaDeImpresionesDto {
  impresiones: ImpresionDto[];
  folios: FoliosDto[];
  /** Avisos de la empresa: libros atrasados (C. Trib. art. 94 num. 4). Solo informan. */
  avisos: string[];
}

/** Lo que devuelve imprimir en definitivo: la impresión y, si quedan pocos folios, el aviso. */
export interface ResultadoDeImpresionDto {
  impresion: ImpresionDto;
  aviso: string | null;
}

export function aImpresionDto(impresion: Impresion): ImpresionDto {
  return {
    id: impresion.id,
    libro: impresion.libro,
    nombreDelLibro: NOMBRE_LEGAL_DEL_LIBRO[impresion.libro],
    ejercicio: impresion.ejercicio,
    desdeMes: impresion.desdeMes,
    hastaMes: impresion.hastaMes,
    modo: impresion.modo,
    folioDesde: impresion.folioDesde,
    folioHasta: impresion.folioHasta,
    paginas: impresion.paginas,
    resolucionDeHabilitacion: impresion.resolucionDeHabilitacion,
    tieneAnexo: impresion.anexoArchivoId !== null,
    anulada: impresion.anuladaEn !== null,
    anuladaEn: impresion.anuladaEn?.toISOString() ?? null,
    motivo: impresion.motivo,
    tieneConstancia: impresion.constanciaArchivoId !== null,
    creadoEn: impresion.creadoEn.toISOString(),
    creadoPor: impresion.creadoPor,
  };
}

export function aFoliosDto(folios: FoliosDelLibro): FoliosDto {
  return {
    libro: folios.libro,
    nombreDelLibro: NOMBRE_LEGAL_DEL_LIBRO[folios.libro],
    ultimoFolio: folios.ultimoFolio,
    siguienteFolio: folios.ultimoFolio + 1,
    habilitacion: folios.habilitacion,
    foliosRestantes: foliosRestantes(folios),
    aviso: avisoDeFolios(folios),
  };
}

/** Los cuatro libros, con ceros y sin habilitación los que la empresa aún no ha tocado. */
export function foliosDeTodosLosLibros(guardados: readonly FoliosDelLibro[]): FoliosDto[] {
  return LIBROS.map((libro) =>
    aFoliosDto(guardados.find((f) => f.libro === libro) ?? { libro, ultimoFolio: 0, habilitacion: null }),
  );
}
