import { and, desc, eq, isNull, max, ne, or, sql } from 'drizzle-orm';
import { usuarioRoles } from '../../../autorizacion/infraestructura/persistencia/permisos-de-usuario.tablas.js';
import { roles } from '../../../autorizacion/infraestructura/persistencia/roles.tablas.js';
import { transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios, empresas } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cuentas } from '../../../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import type { AvisoDeLaCuentaDto } from '../../aplicacion/dto/aviso.dto.js';
import type { AvisosDeLaCuenta, NuevoAviso } from '../../aplicacion/puertos/avisos-de-la-cuenta.js';
import { DIAS_A_LA_VISTA_DE_UN_AVISO } from '../../dominio/plazo-del-aviso.js';
import { avisosDeLaCuenta } from './avisos.tablas.js';
import { nombreCompleto } from './consultas-usuarios.drizzle.js';
import { usuarios } from './usuarios.tablas.js';

/** Sin marcar, o marcado hace menos del plazo. */
const todaviaALaVista = () =>
  or(
    isNull(avisosDeLaCuenta.entendidoEn),
    sql`${avisosDeLaCuenta.entendidoEn} > now() - make_interval(days => ${DIAS_A_LA_VISTA_DE_UN_AVISO})`,
  );

export class AvisosDeLaCuentaDrizzle implements AvisosDeLaCuenta {
  async registrar(cuentaId: string, aviso: NuevoAviso, destinatarios: readonly string[]): Promise<void> {
    const tx = transaccionEnCurso();
    const [anterior] = await tx
      .select({ en: max(avisosDeLaCuenta.ocurridoEn) })
      .from(avisosDeLaCuenta)
      .where(and(eq(avisosDeLaCuenta.cuentaId, cuentaId), eq(avisosDeLaCuenta.suceso, 'recuperacion')));
    const comun = { ...aviso, cuentaId, recuperacionAnteriorEn: anterior?.en ?? null };
    await tx.insert(avisosDeLaCuenta).values(destinatarios.map((usuarioId) => ({ ...comun, usuarioId })));
  }

  async conAccesoTotal(cuentaId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ id: usuarioRoles.usuarioId })
      .from(usuarioRoles)
      .innerJoin(roles, eq(roles.id, usuarioRoles.rolId))
      .where(and(eq(usuarioRoles.cuentaId, cuentaId), eq(roles.accesoTotal, true)));
    return filas.map((fila) => fila.id);
  }

  async hayOtrosUsuarios(cuentaId: string, usuarioId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: empresaUsuarios.usuarioId })
      .from(empresaUsuarios)
      .innerJoin(empresas, eq(empresas.id, empresaUsuarios.empresaId))
      .where(and(eq(empresas.cuentaId, cuentaId), ne(empresaUsuarios.usuarioId, usuarioId)))
      .limit(1);
    return filas.length > 0;
  }

  pendientesDe(cuentaId: string, usuarioId: string): Promise<AvisoDeLaCuentaDto[]> {
    return transaccionEnCurso()
      .select({
        id: avisosDeLaCuenta.id,
        suceso: avisosDeLaCuenta.suceso,
        sobre: sql<string>`${nombreCompleto} || ' (' || ${usuarios.usuario} || ')'`,
        motivo: avisosDeLaCuenta.motivo,
        ocurridoEn: avisosDeLaCuenta.ocurridoEn,
        altaTerminadaEn: cuentas.altaTerminadaEn,
        recuperacionAnteriorEn: avisosDeLaCuenta.recuperacionAnteriorEn,
        entendidoEn: avisosDeLaCuenta.entendidoEn,
      })
      .from(avisosDeLaCuenta)
      .innerJoin(usuarios, eq(usuarios.id, avisosDeLaCuenta.sobreUsuarioId))
      .innerJoin(cuentas, eq(cuentas.id, avisosDeLaCuenta.cuentaId))
      .where(and(eq(avisosDeLaCuenta.cuentaId, cuentaId), eq(avisosDeLaCuenta.usuarioId, usuarioId), todaviaALaVista()))
      .orderBy(desc(avisosDeLaCuenta.ocurridoEn));
  }

  async entender(avisoId: string, usuarioId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .update(avisosDeLaCuenta)
      .set({ entendidoEn: sql`now()` })
      .where(and(eq(avisosDeLaCuenta.id, avisoId), eq(avisosDeLaCuenta.usuarioId, usuarioId)))
      .returning({ id: avisosDeLaCuenta.id });
    return filas.length > 0;
  }
}
