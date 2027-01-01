import { sql } from 'drizzle-orm';
import { enlaces } from '../../../contabilidad/infraestructura/persistencia/enlaces.tablas.js';
import { costos } from '../../../activos-fijos/infraestructura/persistencia/costos.tablas.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { movimientos as movimientosBancarios } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { descartesDeLineas } from '../../../inventarios/infraestructura/persistencia/descartes.tablas.js';
import { movimientos as movimientosDeInventario } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { recibosDeFactura } from '../../../libro-de-compras/infraestructura/persistencia/recibos-de-factura.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { pagosDeDocumentos } from '../../../libro-de-compras/infraestructura/persistencia/pagos-de-documentos.tablas.js';

/**
 * Lo que costó la línea: `total − iva + iva no acreditable` (el IVA que no se acredita va al costo), menos lo que la
 * factura posterior de un recibo sacó del costo.
 */
export const costoDeLineaSql = sql<string>`(${lineasDeDocumento.total} - ${lineasDeDocumento.iva} + ${lineasDeDocumento.ivaNoAcreditable} - ${lineasDeDocumento.costoRebajado})`;

/** Lo asignado en vigente a la línea, sin la RLS de localidades (`cultivos.asignado_vigente`, migración 0011). */
export const asignadoDeLineaSql = sql<string>`cultivos.asignado_vigente('linea_de_compra', ${lineasDeDocumento.id})`;

/** Lo asignado en vigente al movimiento de Bancos. */
export const asignadoDeMovimientoSql = sql<string>`cultivos.asignado_vigente('movimiento_bancario', ${movimientosBancarios.id})`;

/** La línea entró al inventario: marcada, con una recepción vigente o con un reparto de costo ya hecho. */
const enInventarioSql = sql`(${lineasDeDocumento.esInventario} or exists (select 1 from ${movimientosDeInventario}
  where ${movimientosDeInventario.lineaDeDocumentoDeCompraId} = ${lineasDeDocumento.id} and ${movimientosDeInventario.vigente}))`;

/** La línea se capitalizó o está marcada para capitalizarse en Activos fijos. */
const enActivosSql = sql`(${lineasDeDocumento.esActivoFijo} or exists (select 1 from ${costos}
  where ${costos.lineaDeDocumentoId} = ${lineasDeDocumento.id} and ${costos.estado} = 'vigente'))`;

/** Se descartó en «Por recibir» porque ya está en los saldos iniciales: su costo ya está contado (INV-5d). */
export const enSaldosInicialesSql = sql<boolean>`exists (select 1 from ${descartesDeLineas}
  where ${descartesDeLineas.lineaDeDocumentoId} = ${lineasDeDocumento.id} and ${descartesDeLineas.vigente}
    and ${descartesDeLineas.causa} = 'saldos_iniciales')`;

/**
 * Línea de un documento vigente que no es nota de crédito ni la factura de un recibo (cuenta el recibo), que no fue a Inventarios ni a Activos fijos y que no está ya
 * en los saldos iniciales.
 */
export const lineaAsignableSql = sql<boolean>`(${documentos.estado} = 'vigente' and ${documentos.tipo} <> 'nota_de_credito'
  and not exists (select 1 from ${recibosDeFactura} where ${recibosDeFactura.facturaId} = ${documentos.id})
  and not ${enInventarioSql} and not ${enActivosSql} and not ${enSaldosInicialesSql})`;

/** El documento es un recibo sin factura: no da derecho a deducir el costo sin ella. */
export const sinFacturaSql = sql<boolean>`(${documentos.tipo} = 'recibo' and not exists (select 1 from ${recibosDeFactura}
  where ${recibosDeFactura.reciboId} = ${documentos.id} and ${recibosDeFactura.vigente}))`;

/**
 * Egreso de Bancos sin factura: un débito o cheque vigente que no es una transferencia, un saldo inicial, el inverso
 * de otro movimiento ni un pago que viene de otro módulo (esos ya tienen su documento). Tampoco lo es el de un
 * concepto de sistema (pago a proveedor, anticipos, caja chica, devoluciones, consumo por documentar…): su costo ya
 * está en otro documento o no es costo. Solo se deja el «sin clasificar». El que paga una factura del libro («Compras ya
 * pagadas») tampoco: el costo ya está en la línea de esa factura. Requiere `conceptos` unido a la consulta.
 */
export const egresoAsignableSql = sql<boolean>`(${movimientosBancarios.tipo} in ('debito', 'cheque')
  and ${movimientosBancarios.anuladoEn} is null and ${movimientosBancarios.revertidoEn} is null
  and ${movimientosBancarios.revierteAId} is null and ${movimientosBancarios.transferenciaId} is null
  and not ${movimientosBancarios.saldoInicial} and ${movimientosBancarios.parteDeApertura} is null
  and ${movimientosBancarios.moduloDeOrigen} is null
  and not exists (select 1 from ${pagosDeDocumentos}
    where ${pagosDeDocumentos.movimientoBancarioId} = ${movimientosBancarios.id} and ${pagosDeDocumentos.estado} = 'vigente')
  and (${conceptos.claveDeSistema} is null or ${conceptos.claveDeSistema} = 'sin_clasificar'))`;

/**
 * El concepto bancario cobra jornales o su carga laboral: su cuenta contable es la misma que la de `jornales_por_pagar`,
 * `prestaciones_por_pagar` o `cuotas_patronales_por_pagar` (corrección 1: pagar el pasivo no vuelve a costear el jornal).
 */
export const pagaJornalesSql = sql<boolean>`exists (select 1 from ${enlaces} as del_concepto
  join ${enlaces} as del_pasivo on del_pasivo.cuenta_id = del_concepto.cuenta_id
  where del_concepto.rol = 'concepto_bancario' and del_concepto.llave = ${conceptos.id}::text
    and del_pasivo.rol in ('jornales_por_pagar', 'prestaciones_por_pagar', 'cuotas_patronales_por_pagar'))`;
