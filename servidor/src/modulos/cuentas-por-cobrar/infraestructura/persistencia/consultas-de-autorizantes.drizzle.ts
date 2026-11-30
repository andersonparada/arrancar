import { and, eq, gt, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { auditoria } from '../../../core/compartido/infraestructura/persistencia/auditoria.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { ConsultasDeAutorizantes } from '../../aplicacion/puertos/puertos-de-autorizaciones.js';

/** Quién puede autorizar y a quién se le quitó un acceso hace poco (la auditoría de la ventana de accesos a cajas). */
export class ConsultasDeAutorizantesDrizzle implements ConsultasDeAutorizantes {
  async usuariosActivosDeLaEmpresa(): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: usuarios.id })
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(
        and(
          eq(empresaUsuarios.empresaId, deLaTransaccion.empresa()),
          eq(usuarios.activo, true),
          eq(usuarios.esSuperacceso, false),
        ),
      );
    return filas.map((fila) => fila.id);
  }

  async usuariosConAccesoQuitadoEnLosUltimosDias(dias: number): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ usuarioId: sql<string>`${auditoria.anterior}->>'usuarioId'` })
      .from(auditoria)
      .where(
        and(
          eq(auditoria.recurso, 'cuentas-por-cobrar.accesos-a-cajas'),
          eq(auditoria.accion, 'quitar'),
          eq(auditoria.empresaId, deLaTransaccion.empresa()),
          gt(auditoria.creadoEn, sql`now() - make_interval(days => ${dias})`),
        ),
      );
    return filas.map((fila) => fila.usuarioId);
  }
}
