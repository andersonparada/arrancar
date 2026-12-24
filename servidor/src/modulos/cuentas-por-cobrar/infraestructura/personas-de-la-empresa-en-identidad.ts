import { and, eq } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { empresaUsuarios } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  cifradorDeContrasenas,
  resolutorDeAccesoDeUsuarios,
  usuariosSinTransaccion,
} from '../../core/identidad/contexto.js';
import { NombreDeUsuario, NombreDeUsuarioInvalido } from '../../core/identidad/dominio/nombre-de-usuario.js';
import { usuarios } from '../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { CredencialDeSegundaPersona, PersonasDeLaEmpresa } from '../aplicacion/puertos/puertos-de-autorizacion.js';

/**
 * Quién puede autorizar y cómo se comprueba, con las piezas de `core/identidad`: los permisos salen del mismo cálculo
 * que arma la sesión y la contraseña se verifica con el cifrador, **sin abrir sesión** (§4.8). Trabaja con la conexión
 * directa y no con la transacción: se usa antes de abrirla, porque verificar una contraseña es lento.
 */
export class PersonasDeLaEmpresaEnIdentidad implements PersonasDeLaEmpresa {
  async conElPermiso(empresaId: string, permiso: string): Promise<string[]> {
    const miembros = await bd
      .select({ id: usuarios.id, usuario: usuarios.usuario })
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(
        and(eq(empresaUsuarios.empresaId, empresaId), eq(usuarios.activo, true), eq(usuarios.esSuperacceso, false)),
      );
    const conPermiso: string[] = [];
    for (const miembro of miembros) {
      const sesion = { id: miembro.id, usuario: miembro.usuario, nombre: '', esSuperacceso: false };
      const acceso = await resolutorDeAccesoDeUsuarios.resolver(sesion, empresaId);
      if (acceso?.permisos.has(permiso)) conPermiso.push(miembro.id);
    }
    return conPermiso;
  }

  async verificarCredencial({ usuario, contrasena }: CredencialDeSegundaPersona): Promise<string | null> {
    const encontrado = await this.buscar(usuario);
    const coincide = await cifradorDeContrasenas.coincide(encontrado?.instantanea().hashContrasena ?? null, contrasena);
    // Una contraseña temporal la conoce quien la puso: no prueba quién la escribe (SOP-1c).
    const sirve = encontrado?.activo && !encontrado.debeCambiarContrasena;
    return encontrado && coincide && sirve ? encontrado.id.valor : null;
  }

  /** Un nombre mal escrito no existe: se responde igual que a un usuario desconocido. */
  private async buscar(texto: string) {
    try {
      return await usuariosSinTransaccion.buscarPorNombre(NombreDeUsuario.crear(texto));
    } catch (error) {
      if (error instanceof NombreDeUsuarioInvalido) return null;
      throw error;
    }
  }
}
