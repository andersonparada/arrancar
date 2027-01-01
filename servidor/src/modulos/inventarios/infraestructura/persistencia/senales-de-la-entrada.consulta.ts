import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DevolucionDeLaEntradaDto } from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import { agrupar } from './agrupar.js';
import { cierresDeEntradasPorFacturar as bajas } from './bajas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { facturasDeEntradas, renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

const devolucionesDe = (entradaIds: string[]) =>
  transaccionEnCurso()
    .select({
      entradaId: documentos.documentoRelacionadoId,
      documentoId: documentos.id,
      numero: documentos.numero,
      fecha: documentos.fecha,
      motivo: documentos.soporte,
      seLaLlevo: documentos.entregadoA,
    })
    .from(documentos)
    .where(
      and(
        inArray(documentos.documentoRelacionadoId, entradaIds),
        eq(documentos.clase, 'devolucion_por_facturar'),
        eq(documentos.estado, 'vigente'),
      ),
    )
    .orderBy(asc(documentos.numero));

/** Las entradas que quien las anotó también le ligó la factura o dio de baja parte de ellas (lo vigente). */
async function mismaPersonaEn(entradaIds: string[]): Promise<Set<string>> {
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
    select distinct d.id
      from ${documentos} d
      join ${movimientos} m on m.documento_id = d.id
     where ${inArray(sql`d.id`, entradaIds)}
       and (exists (select 1 from ${ligados} r join ${facturasDeEntradas} f on f.id = r.factura_de_entrada_id
                     where r.movimiento_id = m.id and r.vigente and f.creado_por = d.creado_por)
         or exists (select 1 from ${bajas} b where b.movimiento_id = m.id and b.vigente and b.creado_por = d.creado_por))`);
  return new Set(rows.map((fila) => fila.id));
}

export interface SenalesDeLaEntrada {
  devoluciones: DevolucionDeLaEntradaDto[];
  mismaPersona: boolean;
}

/** Lo que la lista y la ficha señalan de cada entrada, además de sus saldos. */
export async function senalesDe(entradaIds: string[]): Promise<(entradaId: string) => SenalesDeLaEntrada> {
  const devoluciones = agrupar(
    await devolucionesDe(entradaIds),
    (fila) => fila.entradaId!,
    ({ entradaId: _entrada, ...devolucion }) => devolucion,
  );
  const mismaPersona = await mismaPersonaEn(entradaIds);
  return (id) => ({ devoluciones: devoluciones.get(id) ?? [], mismaPersona: mismaPersona.has(id) });
}
