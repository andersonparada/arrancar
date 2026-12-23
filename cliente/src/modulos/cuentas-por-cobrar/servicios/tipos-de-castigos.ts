export type CausaDeCastigo = 'gestion_agotada' | 'cobro_judicial' | 'prescripcion' | 'insolvencia' | 'otra';
export type EstadoDeCastigo = 'vigente' | 'anulado';

export interface Recuperacion {
  id: string;
  castigoId: string;
  fecha: string;
  monto: string;
  motivo: string;
  estado: EstadoDeCastigo;
}

export interface Castigo {
  id: string;
  /** El correlativo, como `3/2026`. */
  numero: string;
  clienteId: string;
  clienteNombre: string;
  cargoId: string;
  documento: string;
  fecha: string;
  monto: string;
  recuperado: string;
  causa: CausaDeCastigo;
  motivo: string;
  respaldo: string;
  tieneArchivo: boolean;
  estado: EstadoDeCastigo;
  motivoDeAnulacion: string | null;
  recuperaciones: Recuperacion[];
  /** Advertencias fiscales y de respaldo que da el servidor; ninguna impide nada. */
  avisos: string[];
}

/** Lo que el servidor dice antes de castigar: cuánto se debe, desde qué fecha y qué advertir. */
export interface PropuestaDeCastigo {
  cargoId: string;
  documento: string;
  clienteNombre: string;
  saldo: string;
  fechaMinima: string;
  /** La frase que explica la fecha mínima para el monto pedido. */
  motivoDeFechaMinima: string;
  avisos: string[];
  /** El del régimen de ISR de la fecha pedida; `null` si el cargo no depende de él. */
  avisoDeIsr: string | null;
}

export interface SolicitudDeCastigo {
  cargoId: string;
  monto: string;
  causa: CausaDeCastigo;
  motivo: string;
  respaldo: string;
  fecha?: string;
}

export interface SolicitudDeRecuperacion {
  monto: string;
  motivo: string;
  fecha?: string;
}

export interface ConsultaDeCastigos {
  clienteId?: string;
  cargoId?: string;
  estado?: EstadoDeCastigo;
  pagina: number;
  limite: number;
}

export interface PaginaDeCastigos {
  filas: Castigo[];
  total: number;
}
