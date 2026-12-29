import type { Intento, Tomada } from './repositorio-del-envio.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';

/** Lo que la bandeja enseña: nunca el cliente ni el monto (M1). */
export type FilaDeLaBandeja = Pick<
  Solicitud,
  | 'id'
  | 'operacion'
  | 'clase'
  | 'tipoDte'
  | 'estado'
  | 'motivoDeRevision'
  | 'camposConDiferencias'
  | 'intentos'
  | 'recursoDueno'
  | 'documentoDuenoId'
  | 'autorizacion'
  | 'serie'
  | 'numero'
  | 'codigoDeRechazo'
  | 'motivoDeRechazo'
  | 'captura'
  | 'aceptacion'
> & {
  autoaprobada: boolean;
  proximoIntentoEn: Date;
  enviadaEn: Date | null;
  solicitadaPorId: string;
  esDePractica: boolean;
  emitidoEn: Date;
  creadoEn: Date;
  errorDeEntrega: string | null;
  motivoDeLaSat: string | null;
  solicitadaPor: string;
  conexion: string;
};

export interface RepositorioDeBandeja {
  /** Las últimas 200, de la más reciente a la más antigua. */
  listar(estado?: string): Promise<FilaDeLaBandeja[]>;
  buscar(id: string): Promise<FilaDeLaBandeja | null>;
  intentosDe(id: string): Promise<Intento[]>;
  /** Que se vuelva a mirar ya. `false` si no está esperando nada o alguien la tiene tomada. */
  apurar(id: string): Promise<boolean>;
  /** `false` si ya no estaba sin respuesta y sin turno: otra persona la resolvió a la vez. */
  autorizarReenvio(id: string, pedido: { usuarioId: string; autoaprobada: boolean }): Promise<boolean>;
  /** Lo que lleva sin certificar: cuántos documentos y desde cuándo el más viejo. */
  sinCertificar(): Promise<{ cuantas: number; desde: Date | null }>;
  /** Un turno para quien resuelve a mano; `null` si no está en revisión o alguien la tiene. */
  tomarParaResolver(id: string): Promise<Tomada | null>;
}
