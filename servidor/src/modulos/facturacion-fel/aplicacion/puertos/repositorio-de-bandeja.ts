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
  codigoDeErrorDeEntrega: string | null;
  motivoDeLaSat: string | null;
  solicitadaPor: string;
  conexion: string;
  conexionDetenida: boolean;
  tieneConstancia: boolean;
  anulada: boolean;
  entregada: boolean;
  sustituida: boolean;
  /** Rechazada que ya se corrigió o cuya venta se anuló. */
  atendida: boolean;
};

export interface ListaDeLaBandeja {
  filas: FilaDeLaBandeja[];
  /** Quedaron terminadas sin enseñar. */
  hayMasTerminadas: boolean;
}

export interface CuantasDesde {
  cuantas: number;
  /** La creación de la más vieja. */
  desde: Date | null;
}

export interface RepositorioDeBandeja {
  /** Todo lo sin terminar, de lo más viejo a lo más nuevo, y después las últimas 200 terminadas. */
  listar(estado?: string): Promise<ListaDeLaBandeja>;
  buscar(id: string): Promise<FilaDeLaBandeja | null>;
  intentosDe(id: string): Promise<Intento[]>;
  /** El archivo que trajo quien confirmó una anulación; `null` si la solicitud no tiene. */
  constanciaDe(id: string): Promise<{ archivoId: string; conexionId: string } | null>;
  /** Que se vuelva a mirar ya. `false` si no está esperando nada o alguien la tiene tomada. */
  apurar(id: string): Promise<boolean>;
  /** Deja el motivo y la apura. `false` si no le falta registrarse por un mes declarado o alguien la tiene. */
  declararElMes(id: string, pedido: { usuarioId: string; motivo: string }): Promise<boolean>;
  /** `false` si ya no estaba sin respuesta y sin turno: otra persona la resolvió a la vez. */
  autorizarReenvio(id: string, pedido: { usuarioId: string; autoaprobada: boolean }): Promise<boolean>;
  /** Lo que lleva sin certificar: cuántos documentos y desde cuándo el más viejo. */
  sinCertificar(): Promise<CuantasDesde>;
  /** Documentos que esperan que alguien los revise. */
  enRevision(): Promise<CuantasDesde>;
  /** Un turno para quien resuelve a mano; `null` si no está en revisión o alguien la tiene. */
  tomarParaResolver(id: string): Promise<Tomada | null>;
}
