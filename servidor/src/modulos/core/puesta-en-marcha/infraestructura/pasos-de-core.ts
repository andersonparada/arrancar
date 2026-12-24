import { and, eq, sql } from 'drizzle-orm';
import { roles } from '../../autorizacion/infraestructura/persistencia/roles.tablas.js';
import { empresaUsuarios } from '../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { DefinicionPasoDePuestaEnMarcha } from '../../modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import { existe } from './existe.js';

/**
 * Pasos de la guía «Primeros pasos» que aporta el núcleo. `core.roles` y `core.empresa_usuarios` se leen sin
 * seguridad por filas de la empresa, así que cada consulta escribe su propio filtro (por cuenta o por empresa): sin él
 * contaría lo de otras cuentas.
 */
export const pasosDeCore: readonly DefinicionPasoDePuestaEnMarcha[] = [
  {
    clave: 'core.roles',
    permisos: ['roles.ver', 'roles.crear'],
    /** Hecho cuando la cuenta tiene más de un rol (el propietario ya nace con el suyo). */
    hecho: ({ cuentaId }) => existe(sql`select 1 from ${roles} where ${eq(roles.cuentaId, cuentaId)} limit 1 offset 1`),
  },
  {
    clave: 'core.usuarios',
    permisos: ['usuarios.ver', 'usuarios.crear'],
    /** Hecho cuando más de un miembro puede entrar: ni inactivo ni con la contraseña anulada al terminar el alta. */
    hecho: ({ empresaId }) =>
      existe(sql`
        select 1 from ${empresaUsuarios}
        join ${usuarios} on ${usuarios.id} = ${empresaUsuarios.usuarioId}
        where ${and(
          eq(empresaUsuarios.empresaId, empresaId),
          eq(usuarios.activo, true),
          eq(usuarios.sinContrasena, false),
        )}
        limit 1 offset 1`),
  },
];
