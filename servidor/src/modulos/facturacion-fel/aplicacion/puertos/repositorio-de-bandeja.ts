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
> & {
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
  /** De «en revisión» a «incierta», con el permiso de una persona para reenviar. */
  autorizarReenvio(id: string, usuarioId: string): Promise<void>;
  /** Un turno para quien resuelve a mano; `null` si no está en revisión o alguien la tiene. */
  tomarParaResolver(id: string): Promise<Tomada | null>;
  personasDeLaEmpresa(): Promise<number>;
}
