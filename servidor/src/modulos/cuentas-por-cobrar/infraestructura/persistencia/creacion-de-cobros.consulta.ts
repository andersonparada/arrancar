import { sql } from 'drizzle-orm';
import type { CreacionDeCobroDirecto, RastroDeCreacionDeCobros } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { filasDe, nombreDeUsuario } from './reportes-de-ventas/comunes.sql.js';

type Fila = { anotada: boolean; autorizada: boolean; autorizadoPor: string | null; autoaprobada: boolean | null };

/** Lee de la auditoría cómo se creó un cobro directo (recurso sin datos sensibles). */
export class CreacionDeCobrosDrizzle implements RastroDeCreacionDeCobros {
  async creacionDe(cobroId: string): Promise<CreacionDeCobroDirecto | null> {
    const [fila] = await filasDe<Fila>(sql`
      select a.anterior ? 'autorizacion' as anotada,
             coalesce(jsonb_typeof(a.anterior->'autorizacion') = 'object', false) as autorizada,
             ${nombreDeUsuario("(a.anterior->'autorizacion'->>'autorizadaPor')::uuid")} as "autorizadoPor",
             (a.anterior->'autorizacion'->>'autoaprobada')::boolean as autoaprobada
        from core.auditoria a
       where a.recurso = 'cuentas-por-cobrar.cobros' and a.registro_id = ${cobroId} and a.accion = 'crear'
       limit 1`);
    if (!fila) return null;
    const { anotada, autorizada, autorizadoPor, autoaprobada } = fila;
    return { anotada, autorizacion: autorizada ? { autorizadoPor, autoaprobada: autoaprobada === true } : null };
  }
}
