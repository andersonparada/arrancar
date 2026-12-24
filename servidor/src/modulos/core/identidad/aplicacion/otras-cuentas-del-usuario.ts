import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { EmpresasDeLaSesion } from './puertos/empresas-de-la-sesion.js';

/**
 * Un contexto por cada **otra** cuenta activa donde trabaja el usuario (con una de sus empresas), a nombre del
 * operador: para lo que hay que comprobar o anotar allí cuando cambia su contraseña.
 */
export async function otrasCuentasDelUsuario(
  empresas: Pick<EmpresasDeLaSesion, 'disponiblesPara'>,
  usuarioId: string,
  operador: Operador,
): Promise<ContextoEmpresa[]> {
  const disponibles = await empresas.disponiblesPara(usuarioId);
  const porCuenta = new Map(disponibles.map((empresa) => [empresa.cuentaId, empresa.id]));
  porCuenta.delete(operador.cuentaId);
  return [...porCuenta].map(([cuentaId, empresaId]) => ({ cuentaId, empresaId, usuarioId: operador.usuarioId }));
}
