import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { activos } from './activos.tablas.js';
import { costos } from './costos.tablas.js';
import { mejoras } from './mejoras.tablas.js';
import { diaDeGuatemala } from './sql-de-lineas.js';

/**
 * Cuántas notas de crédito sin marca tienen costos vigentes en un activo del balance, asentados antes de `fecha`. La
 * fecha de asiento es la de la mejora o, sin ella, el día en que se aplicó; en un costo pasado a otra obra, la del
 * primero de la cadena.
 */
export async function notasSinMarcaAplicadasAntesDe(fecha: string): Promise<number> {
  const asiento = sql`coalesce(${mejoras.fecha}, ${diaDeGuatemala(sql`raiz.creado_en`)})`;
  const consulta = sql<{ cantidad: number }>`select count(distinct ${documentos.id})::int as cantidad
    from ${costos}
    join ${costos} raiz on raiz.id = coalesce(${costos.costoRaizId}, ${costos.id})
    join ${lineasDeDocumento} on ${lineasDeDocumento.id} = ${costos.lineaDeDocumentoId}
    join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
    join ${activos} on ${activos.id} = ${costos.activoId}
    left join ${mejoras} on ${mejoras.id} = raiz.mejora_id
    where ${costos.estado} = 'vigente' and ${documentos.tipo} = 'nota_de_credito'
      and not ${lineasDeDocumento.esActivoFijo} and ${activos.tipoDeRegistro} <> 'bien_de_control'
      and ${asiento} < ${fecha}`;
  const { rows } = await transaccionEnCurso().execute<{ cantidad: number }>(consulta);
  return rows[0]?.cantidad ?? 0;
}
