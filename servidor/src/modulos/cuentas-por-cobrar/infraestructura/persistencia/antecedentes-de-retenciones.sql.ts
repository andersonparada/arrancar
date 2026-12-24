import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AntecedenteDeRetencion } from '../../dominio/cobros/retencion-parecida.js';

/** De las retenciones del cliente aplicadas a un saldo inicial, el saldo de su última aplicación. */
export async function antecedentesDeRetenciones(clienteId: string): Promise<AntecedenteDeRetencion[]> {
  const { rows } = await transaccionEnCurso().execute<AntecedenteDeRetencion & Record<string, unknown>>(sql`
    select distinct on (a.retencion_recibida_id)
      a.retencion_recibida_id as "retencionId", d.tipo as "tipoDelDocumento",
      d.fecha_emision::text as "fechaDelDocumento", d.estado = 'anulado' as anulado
    from cuentas_por_cobrar.retenciones_aplicadas a
    join cuentas_por_cobrar.documentos d on d.id = a.cargo_id
    where a.cliente_id = ${clienteId} and d.origen = 'saldo_inicial'
    order by a.retencion_recibida_id, a.creado_en desc`);
  return rows;
}
