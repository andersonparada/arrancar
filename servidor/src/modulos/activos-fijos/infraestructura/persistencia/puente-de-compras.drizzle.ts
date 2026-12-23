import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  CorteDeLaPuente,
  PendienteDeCapitalizar,
  PuenteDeCompras,
} from '../../aplicacion/puertos/puente-de-compras.js';
import { activos } from './activos.tablas.js';
import { costos } from './costos.tablas.js';
import { descartesDeLineas } from './descartes.tablas.js';
import { mejoras } from './mejoras.tablas.js';
import { costoFirmadoSql, diaDeGuatemala } from './sql-de-lineas.js';

type Fila = { saldo: string; compras: number; monto_de_compras: string; notas: number; monto_de_notas: string };

/** La línea estaba descartada en la fecha y no se había devuelto. */
const descartadaAl = (fecha: string) => sql`exists (select 1 from ${descartesDeLineas}
  where ${descartesDeLineas.lineaDeDocumentoId} = ${lineasDeDocumento.id}
    and ${diaDeGuatemala(descartesDeLineas.creadoEn)} <= ${fecha}::date
    and (${descartesDeLineas.vigente} or ${diaDeGuatemala(descartesDeLineas.devueltoEn)} > ${fecha}::date))`;

/**
 * Lo capitalizado de la línea con el costo vivo en la fecha: el que va a un activo que ya contaba y el llevado a bienes
 * de control. Cada costo cuenta por su fecha de asiento (la de la mejora o, sin mejora, el día en que se capitalizó),
 * sin mirar el estado ni la fecha del documento.
 */
const capitalizadoAl = (fecha: string) => sql`
  select sum(${costos.monto}) filter (
           where ${activos.tipoDeRegistro} = 'activo' and ${activos.fechaDeAdquisicion} <= ${fecha}::date) as en_activos,
         sum(${costos.monto}) filter (where ${activos.tipoDeRegistro} = 'bien_de_control') as en_control
    from ${costos}
    join ${activos} on ${activos.id} = ${costos.activoId}
    left join ${mejoras} on ${mejoras.id} = ${costos.mejoraId}
   where ${costos.lineaDeDocumentoId} = ${lineasDeDocumento.id}
     and coalesce(${mejoras.fecha}, ${diaDeGuatemala(costos.creadoEn)}) <= ${fecha}::date
     and (${costos.estado} = 'vigente' or ${diaDeGuatemala(costos.anuladoEn)} > ${fecha}::date)`;

/** Cada línea de activo fijo que no estaba descartada, con su costo y lo capitalizado a la fecha. */
const lineasAl = ({ fecha, fechaDeInicio }: CorteDeLaPuente): SQL => sql`
  select ${documentos.id} as documento_id, ${documentos.tipo} = 'nota_de_credito' as es_nota,
         ${documentos.estado} = 'vigente'
           and greatest(${documentos.fechaEmision}, ${fechaDeInicio}::date) <= ${fecha}::date as cuenta,
         ${costoFirmadoSql} as costo,
         coalesce(k.en_activos, 0) as en_activos, coalesce(k.en_control, 0) as en_control
    from ${lineasDeDocumento}
    join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
    left join lateral (${capitalizadoAl(fecha)}) k on true
   where ${lineasDeDocumento.esActivoFijo} and not ${descartadaAl(fecha)}`;

const aPendiente = (fila: Fila): PendienteDeCapitalizar => ({
  saldoCentavos: aCentavos(fila.saldo),
  compras: { cantidad: fila.compras, montoCentavos: aCentavos(fila.monto_de_compras) },
  notas: { cantidad: fila.notas, montoCentavos: aCentavos(fila.monto_de_notas) },
});

/** Las tablas leídas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class PuenteDeComprasDrizzle implements PuenteDeCompras {
  async pendienteAl(corte: CorteDeLaPuente): Promise<PendienteDeCapitalizar> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      with lineas as (${lineasAl(corte)}), saldos as (
        select documento_id, es_nota, cuenta,
               case when cuenta then costo - en_control else 0 end - en_activos as pendiente
          from lineas)
      select coalesce(sum(pendiente), 0)::text as saldo,
             (count(distinct documento_id) filter (where cuenta and not es_nota and pendiente > 0))::int as compras,
             coalesce(sum(pendiente) filter (where cuenta and not es_nota and pendiente > 0), 0)::text
               as monto_de_compras,
             (count(distinct documento_id) filter (where cuenta and es_nota and pendiente < 0))::int as notas,
             coalesce(-sum(pendiente) filter (where cuenta and es_nota and pendiente < 0), 0)::text as monto_de_notas
        from saldos`);
    return aPendiente(rows[0]!);
  }
}
