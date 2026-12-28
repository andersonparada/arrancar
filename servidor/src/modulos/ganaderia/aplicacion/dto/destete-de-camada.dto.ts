import type { SinDestetados } from '../../dominio/destete-de-camada.js';
import type { EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';

/** El destete de la camada de una cerda. */
export interface DesteteDeCamadaDto {
  id: string;
  madreId: string;
  partoId: string;
  fecha: string;
  cabezas: number;
  pesoTotalKg: string | null;
  sinDestetados: SinDestetados | null;
  loteDeOrigenId: string | null;
  loteDeDestinoId: string | null;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que se recibe para destetar una camada; sin lotes, el origen es el de la camada y el destino, el mismo. */
export interface SolicitudDeDesteteDeCamada {
  partoId: string;
  fecha: string;
  cabezas: number;
  pesoTotalKg: string | null;
  sinDestetados: SinDestetados | null;
  loteDeOrigenId: string | null;
  loteDeDestinoId: string | null;
  claveDeCaptura: string;
}

export interface DesteteDeCamadaRegistradoDto {
  destete: DesteteDeCamadaDto;
  /** Para informar la diferencia con lo destetado; nada se ajusta solo. */
  nacidosVivos: number;
  repetido: boolean;
}
