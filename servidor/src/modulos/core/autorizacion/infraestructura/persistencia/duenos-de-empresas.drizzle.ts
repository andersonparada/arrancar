import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { auditoria } from '../../../compartido/infraestructura/persistencia/auditoria.tablas.js';
import { contextoEnCurso, transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../identidad/infraestructura/persistencia/usuarios.tablas.js';
import type {
  CandidatoADueno,
  DuenoDto,
  DuenosDeEmpresas,
  NuevoDueno,
  RepositorioDeDuenos,
} from '../../aplicacion/puertos/duenos-de-empresas.js';
import { duenosDeEmpresas } from './duenos.tablas.js';

const nombreCompleto = sql<string>`${usuarios.nombres} || ' ' || ${usuarios.apellidos}`;

export class DuenosDeEmpresasDrizzle implements DuenosDeEmpresas, RepositorioDeDuenos {
  async vigentes(empresaId: string): Promise<DuenoDto[]> {
    return transaccionEnCurso()
      .select({
        id: duenosDeEmpresas.id,
        usuarioId: duenosDeEmpresas.usuarioId,
        usuario: usuarios.usuario,
        nombre: nombreCompleto,
        motivo: duenosDeEmpresas.motivo,
        designadoEn: duenosDeEmpresas.designadoEn,
      })
      .from(duenosDeEmpresas)
      .innerJoin(usuarios, eq(usuarios.id, duenosDeEmpresas.usuarioId))
      .where(and(eq(duenosDeEmpresas.empresaId, empresaId), isNull(duenosDeEmpresas.retiradoEn)))
      .orderBy(asc(usuarios.usuario));
  }

  async candidatos(empresaId: string): Promise<CandidatoADueno[]> {
    return transaccionEnCurso()
      .select({ id: usuarios.id, usuario: usuarios.usuario, nombre: nombreCompleto })
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(
        and(eq(empresaUsuarios.empresaId, empresaId), eq(usuarios.esSuperacceso, false), eq(usuarios.activo, true)),
      )
      .orderBy(asc(usuarios.usuario));
  }

  async agregar(dueno: NuevoDueno): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(duenosDeEmpresas)
      .values(dueno)
      .returning({ id: duenosDeEmpresas.id });
    return fila!.id;
  }

  async retirar(id: string, { motivo, retiradoPor }: { motivo: string; retiradoPor: string }): Promise<void> {
    await transaccionEnCurso()
      .update(duenosDeEmpresas)
      .set({ retiradoPor, retiradoEn: sql`now()`, motivoDeRetiro: motivo })
      .where(eq(duenosDeEmpresas.id, id));
  }

  async elUsuarioPuedeActuarSolo(): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ desde: string | null }>(
      sql`select core.dueno_vigente_de_la_transaccion()::text as desde`,
    );
    const desde = rows[0]?.desde;
    return !!desde && this.cambioSuContrasenaDespuesDe(desde);
  }

  /** El último cambio de su contraseña es suyo y posterior al nombramiento; si no se ve, no (se pide otra persona). */
  private async cambioSuContrasenaDespuesDe(desde: string): Promise<boolean> {
    const { usuarioId } = contextoEnCurso();
    const [ultimo] = await transaccionEnCurso()
      .select({ autor: auditoria.usuarioId, despues: sql<boolean>`${auditoria.creadoEn} > ${desde}::timestamptz` })
      .from(auditoria)
      .where(
        and(
          eq(auditoria.recurso, 'core.usuarios'),
          eq(auditoria.registroId, usuarioId),
          eq(auditoria.accion, 'cambiar_contrasena'),
        ),
      )
      .orderBy(desc(auditoria.creadoEn))
      .limit(1);
    return !!ultimo && ultimo.autor === usuarioId && ultimo.despues;
  }
}

/** Si el usuario es dueño vigente de cualquier empresa: cruza empresas, así que pasa por su función. */
export async function esDuenoVigente(usuarioId: string): Promise<boolean> {
  const { rows } = await transaccionEnCurso().execute<{ es: boolean }>(
    sql`select core.es_dueno_vigente(${usuarioId}::uuid) as es`,
  );
  return rows[0]!.es;
}
