import { and, desc, eq, lte, sql } from 'drizzle-orm';
import { auditoria } from '../../../compartido/infraestructura/persistencia/auditoria.tablas.js';
import { transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OrigenDeLaContrasena, OrigenesDeContrasena } from '../../aplicacion/puertos/origen-de-las-contrasenas.js';

/** Vale el último cambio. Corre dentro de la unidad de trabajo de quien pregunta. */
export class OrigenesDeContrasenaDrizzle implements OrigenesDeContrasena {
  async origenDe(usuarioId: string, alMomento?: string | null): Promise<OrigenDeLaContrasena> {
    const [ultimo] = await transaccionEnCurso()
      .select({
        autor: auditoria.usuarioId,
        inicial: sql<boolean>`${auditoria.anterior}->>'inicial' is not distinct from 'true'`,
      })
      .from(auditoria)
      .where(
        and(
          eq(auditoria.recurso, 'core.usuarios'),
          eq(auditoria.registroId, usuarioId),
          eq(auditoria.accion, 'cambiar_contrasena'),
          alMomento ? lte(auditoria.creadoEn, new Date(alMomento)) : undefined,
        ),
      )
      .orderBy(desc(auditoria.creadoEn))
      .limit(1);
    if (!ultimo) return 'no_consta';
    if (ultimo.inicial) return 'inicial';
    return ultimo.autor === usuarioId ? 'propia' : 'puesta_por_otro';
  }
}
