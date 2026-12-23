/** Usuarios que ven una localidad y la bodega de su finca, pero no la bodega de donde salen los insumos. */
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './escenarios.js';

interface Acceso {
  cuenta: CuentaDePrueba;
  localidadId: string;
  bodegaIds: string[];
}

/** El usuario queda con esa localidad y solo esas bodegas. */
export async function crearOperadorDeFinca(
  entorno: EntornoApi,
  { cuenta, localidadId, bodegaIds }: Acceso,
  datos: { nombres: string; apellidos: string; permisos: string[] },
): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, cuenta, datos);
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const { propietario } = cuenta;
  const localidades = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [localidadId],
  });
  const bodegas = await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds });
  expect([localidades.estado, bodegas.estado]).toEqual([200, 200]);
  return usuario;
}
