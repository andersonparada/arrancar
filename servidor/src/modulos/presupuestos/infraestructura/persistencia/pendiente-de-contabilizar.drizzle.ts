import { sql, type SQL } from 'drizzle-orm';
import { enlaces } from '../../../contabilidad/infraestructura/persistencia/enlaces.tablas.js';
import { hechos } from '../../../contabilidad/infraestructura/persistencia/hechos.tablas.js';
import { inicios } from '../../../contabilidad/infraestructura/persistencia/inicios.tablas.js';
import { partidas } from '../../../contabilidad/infraestructura/persistencia/partidas.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { RangoDelReporte } from '../../aplicacion/puertos/lecturas-del-reporte.js';
import type { GastoSinContabilizar } from '../../dominio/contra-real/entrada.js';
import { costoDeLaLinea, signoDelDocumento } from './costo-de-compra.sql.js';

const partidaDelDocumento = (estados: SQL): SQL => sql`exists (select 1 from ${partidas}
  where ${partidas.origenModulo} = 'libro-de-compras.documentos' and ${partidas.origenDocumentoId} = ${documentos.id}
    and ${partidas.estado} in ${estados})`;

/** Los documentos cuyo evento no tiene asiento todavía; se arma una sola vez para todos. */
const conElHechoEnEspera = sql`${documentos.id} in (
  select (${registroDeEventos.datos} ->> 'documentoId')::uuid from ${registroDeEventos}
  left join ${hechos} on ${hechos.eventoId} = ${registroDeEventos.id} and ${hechos.empresaId} = ${registroDeEventos.empresaId}
  where ${registroDeEventos.nombre} = 'libro-de-compras.documento_registrado'
    and (${hechos.eventoId} is null or ${hechos.estado} in ('pendiente', 'con_error')))`;

/** La cuenta del concepto según los enlaces: la suya o, sin ella, la de todos los conceptos. */
const cuentaDelConcepto = sql`coalesce(
  (select ${enlaces.cuentaId} from ${enlaces}
    where ${enlaces.rol} = 'gasto_por_concepto' and ${enlaces.llave} = ${lineasDeDocumento.conceptoId}::text),
  (select ${enlaces.cuentaId} from ${enlaces} where ${enlaces.rol} = 'gasto_por_concepto' and ${enlaces.llave} is null))`;

/**
 * El gasto facturado que aún no está contabilizado. Lo emitido antes del inicio contable lo trae la apertura, y lo del
 * puente o de activo fijo no es gasto.
 */
export async function pendientesDeContabilizar(rango: RangoDelReporte): Promise<GastoSinContabilizar[]> {
  const { desde, antesDe } = rango;
  const { rows } = await transaccionEnCurso().execute<{ concepto: string; cuenta: string | null; monto: string }>(sql`
    select ${lineasDeDocumento.conceptoId} as concepto, ${cuentaDelConcepto} as cuenta,
      sum(${signoDelDocumento} * ${costoDeLaLinea}) as monto
    from ${lineasDeDocumento}
    join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
    where ${documentos.estado} = 'vigente'
      and ${documentos.fechaEmision} >= ${desde}::date and ${documentos.fechaEmision} < ${antesDe}::date
      and ${documentos.fechaEmision} >= coalesce((select ${inicios.fecha} from ${inicios}), ${documentos.fechaEmision})
      and not ${lineasDeDocumento.esActivoFijo}
      and (not ${lineasDeDocumento.enPuenteDeInventario} or ${documentos.claseDeCargo} = 'intereses')
      and not ${partidaDelDocumento(sql`('contabilizada')`)}
      and (${partidaDelDocumento(sql`('borrador', 'por_aprobar')`)} or ${conElHechoEnEspera})
    group by 1, 2`);
  return rows.map(({ concepto, cuenta, monto }) => ({
    conceptoId: concepto,
    cuentaId: cuenta,
    centavos: aCentavos(monto),
  }));
}
