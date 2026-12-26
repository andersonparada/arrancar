import { and, asc, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { auditoria } from '../../../core/compartido/infraestructura/persistencia/auditoria.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { OrigenesDeContrasena } from '../../../core/identidad/aplicacion/puertos/origen-de-las-contrasenas.js';
import { OrigenesDeContrasenaDrizzle } from '../../../core/identidad/infraestructura/persistencia/origen-de-las-contrasenas.drizzle.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { ConsultasDeAutorizantes, PerdidaDeAcceso } from '../../aplicacion/puertos/puertos-de-autorizaciones.js';

const ACCESOS_A_CAJAS = 'cuentas-por-cobrar.accesos-a-cajas';
/** Verlas todas cuenta como usar cada caja: perderlo es perder acceso (VU-P8). */
const VER_TODAS_LAS_CAJAS = 'cuentas-por-cobrar.cajas.ver-todas';
const PERMISOS_DE_ROL = 'core.permisos-de-rol';

/** Una pérdida por persona y clase: la más reciente, que es la que alarga el bloqueo (vienen de la más vieja). */
function laUltimaDeCada(filas: PerdidaDeAcceso[]): PerdidaDeAcceso[] {
  return [...new Map(filas.map((fila) => [`${fila.usuarioId}|${fila.soloSiSigueConPermiso}`, fila])).values()];
}

/** Quién puede autorizar y a quién se le quitó un acceso hace poco (la auditoría de la ventana de accesos a cajas). */
export class ConsultasDeAutorizantesDrizzle implements ConsultasDeAutorizantes {
  constructor(private readonly contrasenas: OrigenesDeContrasena = new OrigenesDeContrasenaDrizzle()) {}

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

  async nombresDe(usuarioIds: readonly string[]): Promise<{ id: string; nombre: string }[]> {
    return transaccionEnCurso()
      .select({ id: usuarios.id, nombre: sql<string>`trim(${usuarios.nombres} || ' ' || ${usuarios.apellidos})` })
      .from(usuarios)
      .where(inArray(usuarios.id, [...usuarioIds]))
      .orderBy(asc(usuarios.nombres), asc(usuarios.apellidos));
  }

  /**
   * La contraseña inicial no bloquea (punto 13 del 2026-12-22: se cerraría la salida que ofrece el mensaje; el reporte
   * la señala); la que otra persona le puso después, sí, hasta que la cambie él (§24.10-Z.2).
   */
  async usaContrasenaPuestaPorOtro(usuarioId: string): Promise<boolean> {
    return (await this.contrasenas.origenDe(usuarioId)) === 'puesta_por_otro';
  }

  async perdidasDeAccesoEnLosUltimosDias(consulta: { dias: number; permiso: string }): Promise<PerdidaDeAcceso[]> {
    const { dias, permiso } = consulta;
    const filas = await transaccionEnCurso()
      .select({
        usuarioId: sql<string | null>`case when ${auditoria.recurso} = ${PERMISOS_DE_ROL} then null
          when ${auditoria.recurso} = ${ACCESOS_A_CAJAS} then ${auditoria.anterior}->>'usuarioId'
          else ${auditoria.registroId} end`,
        soloSiSigueConPermiso: sql<boolean>`${auditoria.recurso} = ${ACCESOS_A_CAJAS}`,
        quitadaEn: auditoria.creadoEn,
      })
      .from(auditoria)
      .where(
        and(
          gt(auditoria.creadoEn, sql`now() - make_interval(days => ${dias})`),
          or(this.quitaDeCaja(), this.quitaDeLaEmpresa(), this.quitaDelPermiso(permiso)),
        ),
      )
      .orderBy(asc(auditoria.creadoEn));
    return laUltimaDeCada(filas);
  }

  private quitaDeCaja() {
    return and(
      eq(auditoria.recurso, ACCESOS_A_CAJAS),
      eq(auditoria.accion, 'quitar'),
      eq(auditoria.empresaId, deLaTransaccion.empresa()),
    );
  }

  /** Sacarlo de la empresa o inactivarlo (mientras siga en ella). */
  private quitaDeLaEmpresa() {
    return or(
      and(
        eq(auditoria.recurso, 'core.empresas-de-usuario'),
        eq(auditoria.accion, 'quitar'),
        sql`${auditoria.anterior}->>'empresaId' = ${deLaTransaccion.empresa()}::text`,
      ),
      and(eq(auditoria.recurso, 'core.usuarios'), eq(auditoria.accion, 'inactivar'), this.esDeLaEmpresa()),
    );
  }

  /** Quitarle un rol o el permiso, directo o por un rol (un rol sin saber a quién: cuenta). */
  private quitaDelPermiso(permiso: string) {
    return and(
      eq(auditoria.accion, 'quitar'),
      or(
        and(eq(auditoria.recurso, 'core.roles-de-usuario'), this.esDeLaEmpresa()),
        and(
          eq(auditoria.recurso, 'core.permisos-de-usuario'),
          this.esDeLaEmpresa(),
          sql`${auditoria.anterior}->>'permiso' in (${permiso}, ${VER_TODAS_LAS_CAJAS})`,
        ),
        and(
          eq(auditoria.recurso, PERMISOS_DE_ROL),
          eq(auditoria.cuentaId, deLaTransaccion.cuenta()),
          sql`(${auditoria.anterior}->>'permiso' in (${permiso}, ${VER_TODAS_LAS_CAJAS}) or ${auditoria.anterior}->>'accesoTotal' = 'true')`,
        ),
      ),
    );
  }

  /** El registro auditado es un usuario que trabaja en la empresa. */
  private esDeLaEmpresa() {
    return sql`${auditoria.registroId} in (select ${empresaUsuarios.usuarioId}::text from ${empresaUsuarios}
      where ${empresaUsuarios.empresaId} = ${deLaTransaccion.empresa()})`;
  }
}
