import type { EstadoDeHecho } from '../../dominio/hechos/estado-de-hecho.js';

export interface HechoDto {
  eventoId: string;
  nombre: string;
  fechaDelHecho: string;
  estado: EstadoDeHecho;
  errorCodigo: string | null;
  errorDetalle: string | null;
  intentos: number;
  procesadoEn: string;
}

export interface FiltroDeHechos {
  estado?: EstadoDeHecho;
  nombre?: string;
  desde?: string;
  hasta?: string;
  pagina: number;
  tamano: number;
}

export interface PaginaDeHechosDto {
  elementos: HechoDto[];
  total: number;
}

/** Lo que dejó un reproceso. */
export interface ResultadoDeReproceso {
  /** Cuántos eventos se revisaron. */
  revisados: number;
  contabilizados: number;
  sinPartida: number;
  anterioresAlInicio: number;
  conError: number;
}
