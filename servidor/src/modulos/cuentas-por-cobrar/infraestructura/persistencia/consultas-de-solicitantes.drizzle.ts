import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { ConsultasDeSolicitantes } from '../../aplicacion/puertos/puertos-de-solicitantes.js';
import type { Solicitante } from '../../dominio/solicitante.js';

export class ConsultasDeSolicitantesDrizzle implements ConsultasDeSolicitantes {
  async delUsuario(usuarioId: string): Promise<Solicitante> {
    const [fila] = await transaccionEnCurso()
      .select({ nombres: usuarios.nombres, apellidos: usuarios.apellidos, usuario: usuarios.usuario })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId));
    return fila!;
  }
}
