import { sql } from 'drizzle-orm';
import { contrasenaPuestaPorOtroAntes } from '../../../core/identidad/infraestructura/persistencia/contrasena-puesta-por-otro.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DatosDelAutorizador } from '../../aplicacion/puertos/puertos-del-efectivo-directo.js';

export interface ControlDeDevolucion {
  autoaprobada: boolean;
  autorizador: DatosDelAutorizador | null;
}

interface Fila extends Record<string, unknown> {
  id: string;
  autoaprobada: boolean;
  desde: string | null;
  alta: string | null;
  suplantada: boolean;
}

/** Los cambios de contraseña de la persona `u`, que la auditoría de la cuenta guarda con su autor. */
const CAMBIOS_DE_CONTRASENA = sql`core.auditoria a
  where a.recurso = 'core.usuarios' and a.accion = 'cambiar_contrasena' and a.registro_id = u.id::text`;

function controlDe({ autoaprobada, desde, alta, suplantada }: Fila): ControlDeDevolucion {
  const autorizador = desde ? { usuarioDesde: desde, dadoDeAltaPor: alta, contrasenaPuestaPorOtro: suplantada } : null;
  return { autoaprobada, autorizador };
}

/** De cada devolución, si se autoaprobó y quién es quien la autorizó. */
export async function controlDeDevoluciones(ids: readonly string[]): Promise<Map<string, ControlDeDevolucion>> {
  if (ids.length === 0) return new Map();
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select d.id, coalesce(u.id = d.creado_por, false) as autoaprobada,
      (u.creado_en at time zone 'America/Guatemala')::date::text as desde,
      (select nullif(trim(p.nombres || ' ' || p.apellidos), '') from core.usuarios p
        where p.id = (select a.usuario_id from ${CAMBIOS_DE_CONTRASENA}
                       and a.anterior->>'inicial' = 'true' limit 1)) as alta,
      ${contrasenaPuestaPorOtroAntes(sql`u.id`, sql`d.creado_en`)} as suplantada
    from cuentas_por_cobrar.devoluciones d
    left join core.usuarios u on u.id = cuentas_por_cobrar.autorizadora_de_operacion(d.autorizacion_id)
    where d.id in (${sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`, `,
    )})`);
  return new Map(rows.map((fila) => [fila.id, controlDe(fila)]));
}
