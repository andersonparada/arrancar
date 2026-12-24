import type { Auditoria } from '../../compartido/aplicacion/auditoria.js';
import type { Usuario } from '../dominio/usuario.js';

export interface CambioAuditado {
  usuario: Usuario;
  motivo?: string | undefined;
  /** Lo que se suma a la entrada: quién la puso y qué provocó. Nunca la contraseña ni su hash. */
  detalle: Record<string, boolean | undefined> & { porSiMismo: boolean };
}

/** Saber que otra persona puso la contraseña de alguien impide que sirva de segunda persona (§24.8-K). */
export function auditarContrasena(auditoria: Auditoria, { usuario, motivo, detalle }: CambioAuditado): Promise<void> {
  const usuarioId = usuario.id.valor;
  return auditoria.registrar({
    recurso: 'core.usuarios',
    registroId: usuarioId,
    accion: 'cambiar_contrasena',
    anterior: { usuarioId, usuario: usuario.instantanea().nombreDeUsuario.valor, ...detalle },
    motivo: motivo ?? null,
  });
}
