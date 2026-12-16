import type { ClaseDeTraslado, EstadoDeTraslado } from '../../dominio/traslado.js';

/** Un traslado tal como lo ve la lista. */
export interface TrasladoDto {
  id: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  localidadDeOrigenId: string;
  /** Nulo si el operador no ve esa finca (solo ve la otra punta del traslado). */
  localidadDeOrigenNombre: string | null;
  localidadDeDestinoId: string;
  localidadDeDestinoNombre: string | null;
  parcelaDeDestinoId: string | null;
  parcelaDeDestinoNombre: string | null;
  loteId: string | null;
  loteNombre: string | null;
  clase: ClaseDeTraslado;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  transportista: string | null;
  placa: string | null;
  cabezas: number;
  estado: EstadoDeTraslado;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
}

/** Un animal que se movió en el traslado. */
export interface AnimalDelTrasladoDto {
  id: string;
  arete: string | null;
  categoria: string;
}

/** El traslado con los animales que movió y sus ubicaciones. */
export interface FichaDeTrasladoDto extends TrasladoDto {
  animales: AnimalDelTrasladoDto[];
}

export interface AvisoDeTraslado {
  codigo: 'guia_de_movilizacion_faltante' | 'potrero_sin_pastoreo' | 'animales_salieron_del_lote';
  mensaje: string;
}

/** Lo que responde trasladar: el traslado y lo que conviene avisar. */
export interface ResultadoDeTraslado {
  traslado: FichaDeTrasladoDto;
  avisos: AvisoDeTraslado[];
}

/** Lo que se recibe para trasladar: animales sueltos o un lote completo, y a dónde. */
export interface SolicitudDeTraslado {
  fecha: string;
  /** Los animales sueltos; o nulo si se traslada un lote (uno de los dos, no ambos). */
  animalIds: string[] | null;
  loteId: string | null;
  localidadDeDestinoId: string;
  parcelaDeDestinoId: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  transportista: string | null;
  placa: string | null;
  observaciones: string | null;
}

export interface SolicitudDeAnulacionDeTraslado {
  motivo: string;
}

export interface FiltroDeTraslados {
  localidadId?: string;
  estado?: EstadoDeTraslado;
  desde?: string;
  hasta?: string;
  /** Cuántos lee, como máximo (los reportes piden uno de más para rechazar la lista cortada). */
  limite?: number;
}
