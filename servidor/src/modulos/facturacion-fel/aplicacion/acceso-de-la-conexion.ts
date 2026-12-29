import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { CifradorDeSecretos } from '../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import { Secreto } from '../../core/secretos/dominio/secreto.js';
import type { Conexion } from '../dominio/conexion.js';
import type { CredencialGuardada, RepositorioDeConexiones } from './puertos/repositorio-de-conexiones.js';

export async function exigirConexion(repositorio: RepositorioDeConexiones, id: string): Promise<Conexion> {
  const conexion = await repositorio.buscar(id);
  if (!conexion) throw new RecursoNoEncontrado('La conexión');
  return conexion;
}

/** Ata cada secreto a su empresa, conexión y campo: copiado a otra fila no se puede descifrar. */
export const contextoDeCredencial = (empresaId: string, conexionId: string, campo: string) =>
  `facturacion-fel.credenciales|${empresaId}|${conexionId}|${campo}`;

/** Cambia cuando se escribe cualquiera de las credenciales: cada cifrado lleva su propio vector. */
export const huellaDeCredenciales = (guardadas: readonly CredencialGuardada[]) =>
  guardadas
    .map(({ campo, iv, cifrado }) => `${campo}|${iv.toString('base64')}|${cifrado.toString('base64')}`)
    .sort()
    .join();

interface Descifrado {
  operador: Pick<Operador, 'empresaId'>;
  cifrador: CifradorDeSecretos;
}

export function descifrarCredenciales(
  guardadas: readonly CredencialGuardada[],
  { operador, cifrador }: Descifrado,
): Record<string, Secreto> {
  return Object.fromEntries(
    guardadas.map((credencial) => {
      const contexto = contextoDeCredencial(operador.empresaId, credencial.conexionId, credencial.campo);
      return [credencial.campo, new Secreto(cifrador.descifrar(credencial, contexto))];
    }),
  );
}
