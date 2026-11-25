import type { DatosDeUso, UsoDeParcela } from '../../dominio/uso.js';

/** Período de uso de una parcela tal como lo ve el usuario. */
export interface UsoDto {
  id: string;
  parcelaId: string;
  uso: UsoDeParcela;
  detalle: string | null;
  desde: string;
  /** Nulo mientras el uso siga vigente. */
  hasta: string | null;
  licenciaInab: string | null;
  contratoId: string | null;
  observaciones: string | null;
  /** Avisos que no bloquean: la licencia del INAB al salir de un bosque, por ejemplo. */
  avisos: string[];
}

/** Lo que se recibe para abrir un uso, ya validado en su forma. */
export type SolicitudDeUso = DatosDeUso;

/** Lo que se recibe para cerrar un uso. */
export interface SolicitudDeCierreDeUso {
  hasta: string;
}
