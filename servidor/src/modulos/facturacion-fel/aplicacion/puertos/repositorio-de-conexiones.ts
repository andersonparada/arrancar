import type { SecretoCifrado } from '../../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import type { Conexion } from '../../dominio/conexion.js';

export type NuevaConexion = Pick<Conexion, 'nombre' | 'certificador' | 'uso' | 'esDePractica' | 'fechaDelContrato'>;

export type CambiosDeConexion = Partial<Omit<Conexion, 'id' | 'certificador' | 'uso' | 'esDePractica'>>;

export interface CredencialGuardada extends SecretoCifrado {
  conexionId: string;
  campo: string;
  cambiadaEn: Date;
  /** Nombre de usuario de quien la escribió. */
  cambiadaPor: string | null;
}

/** Las conexiones y credenciales de la empresa de la transacción. */
export interface RepositorioDeConexiones {
  listar(): Promise<Conexion[]>;
  /** @returns `null` si no es de la empresa. Deja la fila tomada hasta el fin de la transacción. */
  buscar(id: string): Promise<Conexion | null>;
  /** Como `buscar`, sin tomar la fila: para lo que no la cambia. */
  consultar(id: string): Promise<Conexion | null>;
  crear(nueva: NuevaConexion): Promise<Conexion>;
  cambiar(id: string, cambios: CambiosDeConexion): Promise<void>;
  credenciales(conexionId?: string): Promise<CredencialGuardada[]>;
  guardarCredencial(conexionId: string, credencial: SecretoCifrado & { campo: string }): Promise<void>;
  borrarCredenciales(conexionId: string): Promise<void>;
}
