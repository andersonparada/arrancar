import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DevolucionDeLaEntradaDto } from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import { cierresDeEntradasPorFacturar as bajas } from './bajas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { facturasDeEntradas, renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

const devolucionesDe = (entradaId: string): Promise<DevolucionDeLaEntradaDto[]> =>
  transaccionEnCurso()
    .select({
      documentoId: documentos.id,
      numero: documentos.numero,
      fecha: documentos.fecha,
      motivo: documentos.soporte,
      seLaLlevo: documentos.entregadoA,
    })
    .from(documentos)
    .where(
      and(
        eq(documentos.documentoRelacionadoId, entradaId),
        eq(documentos.clase, 'devolucion_por_facturar'),
        eq(documentos.estado, 'vigente'),
      ),
    )
    .orderBy(asc(documentos.numero));

/** Si quien anotó la entrada es quien le ligó la factura o dio de baja parte de ella (lo vigente). */
async function mismaPersonaEn(entradaId: string): Promise<boolean> {
  const { rows } = await transaccionEnCurso().execute(sql`
    select 1
      from ${documentos} d
      join ${movimientos} m on m.documento_id = d.id
     where d.id = ${entradaId}::uuid
       and (exists (select 1 from ${ligados} r join ${facturasDeEntradas} f on f.id = r.factura_de_entrada_id
                     where r.movimiento_id = m.id and r.vigente and f.creado_por = d.creado_por)
         or exists (select 1 from ${bajas} b where b.movimiento_id = m.id and b.vigente and b.creado_por = d.creado_por))
     limit 1`);
  return rows.length > 0;
}

/** Lo que la lista y la ficha señalan de una entrada, además de sus saldos. */
export async function senalesDe(entradaId: string) {
  return { devoluciones: await devolucionesDe(entradaId), mismaPersona: await mismaPersonaEn(entradaId) };
}
