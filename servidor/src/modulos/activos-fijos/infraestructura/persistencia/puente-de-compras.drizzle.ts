import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { compraQueCuentaEnLaPuente } from '../../../core/base-datos/compras-en-la-puente.sql.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  CorteDeLaPuente,
  PendienteDeCapitalizar,
  PuenteDeCompras,
} from '../../aplicacion/puertos/puente-de-compras.js';
import { activos } from './activos.tablas.js';
import { costos } from './costos.tablas.js';
import { mejoras } from './mejoras.tablas.js';
import { salidasAlCorte, type SalidasAlCorte } from './salidas-al-corte.js';
import { costoFirmadoSql, diaDeGuatemala } from './sql-de-lineas.js';

type Fila = { saldo: string; compras: number; monto_de_compras: string; notas: number; monto_de_notas: string };

/**
 * Lo capitalizado de la línea. Capitalizar o anular es un hecho nuevo y cuenta por su fecha: al activo va lo vivo en la
 * fecha, por su fecha de asiento (la de la mejora o, sin mejora, el día en que se capitalizó). El bien de control solo
 * corrige la clasificación de la compra: según `salidasAlCorte`.
 */
const capitalizadoAl = (fecha: string, { deControl }: SalidasAlCorte) => sql`
  select sum(${costos.monto}) filter (
           where ${activos.tipoDeRegistro} = 'activo' and ${activos.fechaDeAdquisicion} <= ${fecha}::date
             and coalesce(${mejoras.fecha}, ${diaDeGuatemala(costos.creadoEn)}) <= ${fecha}::date
             and (${costos.estado} = 'vigente' or ${diaDeGuatemala(costos.anuladoEn)} > ${fecha}::date)) as en_activos,
         sum(${costos.monto}) filter (where ${deControl}) as en_control
    from ${costos}
    join ${activos} on ${activos.id} = ${costos.activoId}
    left join ${mejoras} on ${mejoras.id} = ${costos.mejoraId}
   where ${costos.lineaDeDocumentoId} = ${lineasDeDocumento.id}`;

/**
 * Cada línea de activo fijo, con su costo y lo capitalizado a la fecha. La descartada sigue en la lista:
 * su costo no suma, pero lo que se capitalizó de ella se sigue restando.
 */
function lineasAl(corte: CorteDeLaPuente): SQL {
  const { fecha, fechaDeInicio } = corte;
  const salidas = salidasAlCorte(corte);
  return sql`
  select ${documentos.id} as documento_id, ${documentos.tipo} = 'nota_de_credito' as es_nota,
         ${compraQueCuentaEnLaPuente(documentos, { ...corte, alCorte: fecha })}
           and greatest(${documentos.fechaEmision}, ${fechaDeInicio}::date) <= ${fecha}::date as cuenta,
         ${salidas.descartada} as descartada, ${costoFirmadoSql} as costo,
         coalesce(k.en_activos, 0) as en_activos, coalesce(k.en_control, 0) as en_control
    from ${lineasDeDocumento}
    join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
    left join lateral (${capitalizadoAl(fecha, salidas)}) k on true
   where ${lineasDeDocumento.esActivoFijo}`;
}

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
               case when cuenta and not descartada then costo - en_control else 0 end - en_activos as pendiente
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
