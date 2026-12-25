/** Lo que la auditoría de los cambios de contraseña dice de un usuario en un momento dado, como expresiones SQL. */
import { sql, type SQL } from 'drizzle-orm';

/** Los días antes de un acto en los que un cambio de contraseña hecho por otra persona se señala. */
const DIAS_QUE_SE_MIRAN = 30;

const cambiosDe = (usuarioId: SQL): SQL => sql`core.auditoria a
  where a.recurso = 'core.usuarios' and a.accion = 'cambiar_contrasena' and a.registro_id = (${usuarioId})::text`;

/**
 * ¿Otra persona le puso la contraseña al usuario en los 30 días anteriores al momento? El último cambio no delata una
 * suplantación: quien la pone, entra como él y la cambia.
 */
export const contrasenaPuestaPorOtroAntes = (usuarioId: SQL, momento: SQL): SQL => sql`exists (
  select 1 from ${cambiosDe(usuarioId)} and a.usuario_id <> ${usuarioId}
    and a.creado_en between ${momento} - interval '${sql.raw(String(DIAS_QUE_SE_MIRAN))} days' and ${momento})`;

/** El día, en Guatemala, del último cambio de contraseña del usuario hasta ese momento; nulo si no hay registro. */
export const ultimoCambioDeContrasenaAntes = (usuarioId: SQL, momento: SQL): SQL => sql`(
  select (max(a.creado_en) at time zone 'America/Guatemala')::date::text
    from ${cambiosDe(usuarioId)} and a.creado_en <= ${momento})`;
