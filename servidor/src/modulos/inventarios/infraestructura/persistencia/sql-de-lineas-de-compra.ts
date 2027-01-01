import { sql, type SQL } from 'drizzle-orm';
import {
  compraQueCuentaEnLaPuente,
  type ColumnasDeCompra,
  type CorteConAnuladas,
} from '../../../core/base-datos/compras-en-la-puente.sql.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { recibosDeFactura } from '../../../libro-de-compras/infraestructura/persistencia/recibos-de-factura.tablas.js';
import { descartesDeLineas } from './descartes.tablas.js';
import { facturasDeEntradas, renglonesDeFacturasDeEntradas } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { repartosDeCosto } from './repartos-de-costo.tablas.js';
import { restosDescartados } from './restos.tablas.js';
import { restoSql } from './sql-de-restos.js';

/** Las columnas de una línea del libro que miran las sumas: de la tabla o de un alias suyo dentro de una subconsulta. */
interface ColumnasDeLinea {
  id: SQL;
  total: SQL;
  iva: SQL;
  ivaNoAcreditable: SQL;
  costoRebajado: SQL;
}

const DE_LA_TABLA: ColumnasDeLinea = {
  id: sql`${lineasDeDocumento.id}`,
  total: sql`${lineasDeDocumento.total}`,
  iva: sql`${lineasDeDocumento.iva}`,
  ivaNoAcreditable: sql`${lineasDeDocumento.ivaNoAcreditable}`,
  costoRebajado: sql`${lineasDeDocumento.costoRebajado}`,
};

/** La línea de la factura de una nota: sin alias, la subconsulta compararía la nota consigo misma. */
const DE_LA_FACTURA: ColumnasDeLinea = {
  id: sql.raw('de_la_factura.id'),
  total: sql.raw('de_la_factura.total'),
  iva: sql.raw('de_la_factura.iva'),
  ivaNoAcreditable: sql.raw('de_la_factura.iva_no_acreditable'),
  costoRebajado: sql.raw('de_la_factura.costo_rebajado'),
};

/** La factura de un recibo, como compra: su partida lleva la fecha de recepción, no la de emisión. */
const FACTURA_DEL_RECIBO: ColumnasDeCompra = {
  id: sql.raw('factura.id'),
  estado: sql.raw('factura.estado'),
  fechaEmision: sql.raw('factura.fecha_recepcion'),
  creadoEn: sql.raw('factura.creado_en'),
  anuladoEn: sql.raw('factura.anulado_en'),
};

/**
 * El IVA que la factura de un recibo ya había sacado del costo de su línea al final del día del corte: la factura con
 * efecto hasta entonces y que ese día seguía en el mayor (vigente, o anulada después).
 */
const rebajaAlCorteSql = ({ documentoId, numero }: { documentoId: SQL; numero: SQL }, corte: CorteConAnuladas) =>
  sql`(select coalesce(sum(de_factura.iva - de_factura.iva_no_acreditable), 0)
    from ${recibosDeFactura} as enlace
    join ${documentos} as factura on factura.id = enlace.factura_id
    join ${lineasDeDocumento} as de_factura
      on de_factura.documento_id = factura.id and de_factura.numero = enlace.primera_linea + ${numero} - 1
   where enlace.recibo_id = ${documentoId}
     and greatest(factura.fecha_recepcion, ${corte.fechaDeInicio}::date) <= ${corte.alCorte}::date
     and ${compraQueCuentaEnLaPuente(FACTURA_DEL_RECIBO, corte)})`;

/**
 * Como `costoDeLineaSql`, al final del día del corte: el IVA solo sale del costo desde la fecha de la factura. Recibe las
 * columnas de la línea porque cada consulta les pone su alias.
 */
export const costoAlCorteSql = (
  linea: { total: SQL; iva: SQL; ivaNoAcreditable: SQL; documentoId: SQL; numero: SQL },
  corte: CorteConAnuladas,
) => sql`(${linea.total} - ${linea.iva} + ${linea.ivaNoAcreditable} - ${rebajaAlCorteSql(linea, corte)})`;

const costoDe = ({ total, iva, ivaNoAcreditable, costoRebajado }: ColumnasDeLinea) =>
  sql<string>`(${total} - ${iva} + ${ivaNoAcreditable} - ${costoRebajado})`;

/**
 * Lo que costó la línea para el inventario: `total − iva + iva no acreditable` (el IVA no acreditable y el IDP van al
 * costo), menos el IVA que la factura posterior de un recibo sacó del costo.
 */
export const costoDeLineaSql = costoDe(DE_LA_TABLA);

/** `costoDeLineaSql` al corte, para las lecturas con fecha pasada. */
export const costoDeLineaAlCorteSql = (corte: CorteConAnuladas) =>
  costoAlCorteSql(
    {
      total: DE_LA_TABLA.total,
      iva: DE_LA_TABLA.iva,
      ivaNoAcreditable: DE_LA_TABLA.ivaNoAcreditable,
      documentoId: sql`${documentos.id}`,
      numero: sql`${lineasDeDocumento.numero}`,
    },
    corte,
  );

/** Solo los movimientos con fecha hasta el corte; sin corte, todos. */
const hasta = (corte?: string) => (corte ? sql`and ${movimientos.fecha} <= ${corte}::date` : sql``);

/** Lo repartido de una línea de factura como costo adicional: Σ del monto de sus repartos vigentes. */
const repartidoSql = ({ id }: ColumnasDeLinea, corte?: string) =>
  sql`(select coalesce(sum(${repartosDeCosto.monto}), 0) from ${repartosDeCosto}
  join ${movimientos} on ${movimientos.documentoId} = ${repartosDeCosto.documentoId}
    and ${movimientos.movimientoDeOrigenId} = ${repartosDeCosto.movimientoDeEntradaId}
  where ${movimientos.lineaDeDocumentoDeCompraId} = ${id} and ${movimientos.vigente}
    and ${movimientos.tipo} = 'valor' ${hasta(corte)})`;

/** Lo que cubren de la línea las entradas por facturar ligadas a ella: su costo recibido; la diferencia ya va en los repartos. */
const ligadoSql = ({ id }: ColumnasDeLinea, corte?: string) =>
  sql`(select coalesce(sum(ligado.costo_recibido), 0) from ${renglonesDeFacturasDeEntradas} as ligado
  join ${facturasDeEntradas} as liga on liga.id = ligado.factura_de_entrada_id
  where ligado.linea_de_documento_id = ${id} and ligado.vigente ${corte ? sql`and liga.fecha <= ${corte}::date` : sql``})`;

/**
 * Lo recibido de una línea de factura: Σ del costo de sus entradas vigentes, más lo que se repartió de ella como costo
 * adicional (una línea de flete facturado se aplica repartiéndola, no recibiéndola).
 */
const recibidoSql = (linea: ColumnasDeLinea, corte?: string) =>
  sql`((select coalesce(sum(${movimientos.costoTotal}), 0) from ${movimientos}
  where ${movimientos.lineaDeDocumentoDeCompraId} = ${linea.id} and ${movimientos.vigente}
    and ${movimientos.tipo} = 'entrada' ${hasta(corte)}) + ${repartidoSql(linea, corte)} + ${ligadoSql(linea, corte)})`;

/** Lo que una nota de crédito aplicó a su línea: el costo de sus devoluciones más sus rebajas, vigentes y en positivo. */
const aplicadoDeNotaSql = (
  corte?: string,
) => sql`((select coalesce(sum(coalesce(${movimientos.montoDeNota}, -${movimientos.costoTotal})), 0) from ${movimientos}
  where ${movimientos.lineaDeDocumentoDeCompraId} = ${lineasDeDocumento.id} and ${movimientos.vigente}
    and ${movimientos.tipo} = 'salida' ${hasta(corte)})
  + (select coalesce(-sum(${repartosDeCosto.monto}), 0) from ${repartosDeCosto}
      join ${movimientos} on ${movimientos.documentoId} = ${repartosDeCosto.documentoId}
        and ${movimientos.movimientoDeOrigenId} = ${repartosDeCosto.movimientoDeEntradaId}
     where ${movimientos.lineaDeDocumentoDeCompraId} = ${lineasDeDocumento.id} and ${movimientos.vigente}
       and ${movimientos.tipo} = 'valor' ${hasta(corte)}))`;

/** Lo aplicado a la línea: lo recibido en una factura o lo rebajado y devuelto en una nota de crédito. */
export const aplicadoAlCorteSql = (corte?: string) =>
  sql<string>`(case when ${documentos.tipo} = 'nota_de_credito' then ${aplicadoDeNotaSql(corte)} else ${recibidoSql(DE_LA_TABLA, corte)} end)`;

export const aplicadoSql = aplicadoAlCorteSql();

/** Lo descartado de la línea como resto que nunca llegó (INV-5f), hoy o al corte. */
export const restoDeLineaAlCorteSql = (corte?: string) => restoSql(DE_LA_TABLA.id, corte);

export const restoDeLineaSql = restoDeLineaAlCorteSql();

/** La línea se descartó de la bandeja y no se ha devuelto. */
export const descartadaSql = sql<boolean>`exists (select 1 from ${descartesDeLineas}
  where ${descartesDeLineas.lineaDeDocumentoId} = ${lineasDeDocumento.id} and ${descartesDeLineas.vigente})`;

/** La factura que corrige una nota ya tiene entradas de recepciones vigentes (la nota entra a la bandeja por eso). */
export const facturaConEntradasSql = sql<boolean>`(exists (select 1 from ${movimientos}
  where ${movimientos.documentoDeCompraId} = ${documentos.documentoAfectadoId} and ${movimientos.vigente}
    and ${movimientos.tipo} = 'entrada')
  or exists (select 1 from ${renglonesDeFacturasDeEntradas} as ligado
    where ligado.documento_de_compra_id = ${documentos.documentoAfectadoId} and ligado.vigente))`;

const esNota = sql`${documentos.tipo} = 'nota_de_credito'`;

/** Las líneas de la factura que corrige la nota. */
const lineasDeLaFactura = sql`${lineasDeDocumento} as de_la_factura`;
const DE_LA_AFECTADA = sql`de_la_factura.documento_id = ${documentos.documentoAfectadoId}`;

const conRepartos = sql`exists (select 1 from ${lineasDeLaFactura}
  join ${movimientos} on ${movimientos.lineaDeDocumentoDeCompraId} = de_la_factura.id
  where ${DE_LA_AFECTADA} and ${movimientos.vigente} and ${movimientos.tipo} = 'valor')`;

/** A la factura le queda alguna línea marcada con costo por aplicar. */
const porRecibir = sql`exists (select 1 from ${lineasDeLaFactura}
  where ${DE_LA_AFECTADA} and de_la_factura.es_inventario
    and ${costoDe(DE_LA_FACTURA)} > ${recibidoSql(DE_LA_FACTURA)} + ${restoSql(DE_LA_FACTURA.id)})`;

/** A la factura se le descartó alguna línea, o el resto de una, porque ya estaba en los saldos iniciales. */
const descartadaEnSaldos = sql`(exists (select 1 from ${lineasDeLaFactura}
    join ${descartesDeLineas} on ${descartesDeLineas.lineaDeDocumentoId} = de_la_factura.id
    where ${DE_LA_AFECTADA} and ${descartesDeLineas.vigente} and ${descartesDeLineas.causa} = 'saldos_iniciales')
  or exists (select 1 from ${lineasDeLaFactura}
    join ${restosDescartados} on ${restosDescartados.lineaDeDocumentoId} = de_la_factura.id
    where ${DE_LA_AFECTADA} and ${restosDescartados.vigente} and ${restosDescartados.causa} = 'saldos_iniciales'))`;

/** La factura de la nota está en el saldo inicial: es del sistema anterior o se descartó por eso (INV-5e). */
export const facturaEnSaldosSql = sql<boolean>`(${esNota}
  and (${documentos.facturaAnteriorId} is not null or ${descartadaEnSaldos}))`;

/** Lo que la bandeja dice de la factura de una nota; nulo si la línea no es de una nota. */
export const facturaDeLaNotaSql = {
  conEntradas: sql<boolean | null>`case when ${esNota} then ${facturaConEntradasSql} end`,
  conRepartos: sql<boolean | null>`case when ${esNota} then ${conRepartos} end`,
  porRecibir: sql<boolean | null>`case when ${esNota} then ${porRecibir} end`,
  enSaldos: sql<boolean | null>`case when ${esNota} then ${facturaEnSaldosSql} end`,
};

/** La nota de una factura del sistema anterior, que solo sale pidiendo ver las notas sin marca. */
const delSistemaAnterior = sql`${documentos.facturaAnteriorId} is not null and not ${lineasDeDocumento.esActivoFijo}`;

/**
 * Entra a la bandeja la línea marcada de una factura y toda línea marcada de una nota de crédito. Una nota sin marca
 * entra si su factura tiene entradas, repartos, algo en los saldos iniciales o algo por recibir (lo que nunca llegó se
 * compensa con ella, INV-5f). Las del sistema anterior solo con `notasSinMarca`, para no llenar la bandeja de notas de
 * servicios.
 */
export const entraALaBandejaSql = (notasSinMarca = false) => sql<boolean>`(${lineasDeDocumento.esInventario}
  or (${esNota} and (${facturaConEntradasSql} or ${conRepartos} or ${porRecibir} or ${descartadaEnSaldos}
    ${notasSinMarca ? sql`or (${delSistemaAnterior})` : sql``})))`;
