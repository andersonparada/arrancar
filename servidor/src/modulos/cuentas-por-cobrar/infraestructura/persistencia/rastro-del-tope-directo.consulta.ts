import { sql } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioDelTopeDirecto, RastroDelTopeDirecto } from '../../aplicacion/puertos/puertos-de-controles.js';
import { CLAVES_DE_CONTROLES } from '../../dominio/controles-de-ventas.js';

interface Fila extends Record<string, unknown> {
  fecha: string;
  cambiado_por: string | null;
  antes: string;
  despues: string;
  motivo: string | null;
  autorizado_por: string | null;
  autoaprobado: boolean;
}

const nombreDe = (usuarioId: ReturnType<typeof sql>) =>
  sql`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u where u.id = ${usuarioId})`;

const aCambio = (fila: Fila): CambioDelTopeDirecto => ({
  fecha: new Date(fila.fecha).toISOString(),
  cambiadoPor: fila.cambiado_por,
  antesCentavos: Math.round(Number(fila.antes) * 100),
  despuesCentavos: Math.round(Number(fila.despues) * 100),
  motivo: fila.motivo,
  autorizadoPor: fila.autoaprobado ? null : fila.autorizado_por,
  autoaprobado: fila.autoaprobado,
});

/**
 * Sale del rastro permanente de la variable, que dejan tanto «Controles de ventas y caja» como la ruta de soporte. La
 * autorización está en la entrada de los controles de la misma transacción (mismo `creado_en`).
 */
export class RastroDelTopeDirectoDrizzle implements RastroDelTopeDirecto {
  async ultimoCambio(): Promise<CambioDelTopeDirecto | null> {
    const { empresaId } = contextoEnCurso();
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select c.creado_en as fecha, c.motivo, ${nombreDe(sql`c.usuario_id`)} as cambiado_por,
        c.anterior->>'valorAnterior' as antes, c.anterior->>'valorQueQueda' as despues,
        ${nombreDe(sql`(k.anterior->'autorizacion'->>'autorizadaPor')::uuid`)} as autorizado_por,
        coalesce((k.anterior->'autorizacion'->>'autoaprobada')::boolean, false) as autoaprobado
      from core.auditoria c
      left join core.auditoria k on k.recurso = 'cuentas-por-cobrar.controles' and k.empresa_id = c.empresa_id
        and k.creado_en = c.creado_en and k.anterior->'autorizacion'->'topes' ? 'topeDeCobroDirecto'
      where c.recurso = 'cuentas-por-cobrar.configuracion' and c.empresa_id = ${empresaId}
        and c.registro_id = ${CLAVES_DE_CONTROLES.topeDeCobroDirecto}
      order by c.creado_en desc, c.id desc
      limit 1`);
    return rows[0] ? aCambio(rows[0]) : null;
  }
}
