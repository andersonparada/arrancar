import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  AnuladoEnLaSatYVigente,
  CuadreDelPeriodo,
  DocumentoSinDte,
  DteConDocumento,
  DteSinRegistrar,
  SeccionDelCuadre,
} from '../../dominio/cuadre/cuadre-del-periodo.js';

type EnTexto<T, Campos extends keyof T> = Omit<T, Campos> & { [C in Campos]: string };

export type DteSinRegistrarDto = EnTexto<DteSinRegistrar, 'total' | 'iva'>;
export type DteConDocumentoDto = EnTexto<DteConDocumento, 'total' | 'iva' | 'totalDelLibro' | 'ivaDelLibro'>;
export type AnuladoEnLaSatDto = DteConDocumentoDto & Pick<AnuladoEnLaSatYVigente, 'rectificar'>;
export type DocumentoSinDteDto = EnTexto<DocumentoSinDte, 'total' | 'iva'>;

interface SeccionDto<T> {
  filas: T[];
  total: number;
}

export interface CuadreDto extends Omit<
  CuadreDelPeriodo,
  'sinRegistrar' | 'sinDte' | 'anuladosEnLaSat' | 'montosDistintos'
> {
  sinRegistrar: SeccionDto<DteSinRegistrarDto>;
  sinDte: SeccionDto<DocumentoSinDteDto>;
  anuladosEnLaSat: SeccionDto<AnuladoEnLaSatDto>;
  montosDistintos: SeccionDto<DteConDocumentoDto>;
}

const aDto = <T, D>(seccion: SeccionDelCuadre<T>, convertir: (fila: T) => D): SeccionDto<D> => ({
  filas: seccion.filas.map(convertir),
  total: seccion.total,
});

const dteDto = (dte: DteSinRegistrar): DteSinRegistrarDto => ({
  ...dte,
  total: deCentavos(dte.total),
  iva: deCentavos(dte.iva),
});

const conDocumentoDto = (dte: DteConDocumento): DteConDocumentoDto => ({
  ...dte,
  total: deCentavos(dte.total),
  iva: deCentavos(dte.iva),
  totalDelLibro: deCentavos(dte.totalDelLibro),
  ivaDelLibro: deCentavos(dte.ivaDelLibro),
});

const anuladoDto = (dte: AnuladoEnLaSatYVigente): AnuladoEnLaSatDto => conDocumentoDto(dte) as AnuladoEnLaSatDto;

const sinDteDto = (documento: DocumentoSinDte): DocumentoSinDteDto => ({
  ...documento,
  total: deCentavos(documento.total),
  iva: deCentavos(documento.iva),
});

export function dtoDelCuadre(cuadre: CuadreDelPeriodo): CuadreDto {
  return {
    ...cuadre,
    sinRegistrar: aDto(cuadre.sinRegistrar, dteDto),
    sinDte: aDto(cuadre.sinDte, sinDteDto),
    anuladosEnLaSat: aDto(cuadre.anuladosEnLaSat, anuladoDto),
    montosDistintos: aDto(cuadre.montosDistintos, conDocumentoDto),
  };
}
