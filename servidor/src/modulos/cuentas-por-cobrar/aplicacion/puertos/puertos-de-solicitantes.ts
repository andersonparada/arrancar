import type { Solicitante } from '../../dominio/solicitante.js';

export interface ConsultasDeSolicitantes {
  /** El usuario de la sesión que pide una autorización; corre dentro de la unidad de trabajo en curso. */
  delUsuario(usuarioId: string): Promise<Solicitante>;
}
