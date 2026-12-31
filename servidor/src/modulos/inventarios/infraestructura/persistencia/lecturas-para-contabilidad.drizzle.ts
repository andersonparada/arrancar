import { sql, type SQL } from 'drizzle-orm';
import { compraQueCuentaEnLaPuente } from '../../../core/base-datos/compras-en-la-puente.sql.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  ComprasSinRecibir,
  CorteDelPuente,
  CortesDeComprasSinRecibir,
  EntradaPorFacturarAlCorte,
  LecturasParaContabilidad,
} from '../../aplicacion/puertos/lecturas-para-contabilidad.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import { entradasPorFacturarAl } from './por-facturar-al-corte.consulta.js';
import { aplicadoAlCorteSql, costoDeLineaAlCorteSql, restoDeLineaAlCorteSql } from './sql-de-lineas-de-compra.js';

const deLaConsulta = async <Fila extends Record<string, unknown>>(consulta: ReturnType<typeof sql>) =>
  (await transaccionEnCurso().execute<Fila>(consulta)).rows as Fila[];

/**
 * Si la línea estaba en el puente al final del día `corte`. Manda el primer cambio posterior a esa fecha: un descarte
 * dice cómo estaba antes de él, y una devolución a la bandeja, que estaba fuera. Sin cambios posteriores, como está hoy.
 */
const estabaEnElPuenteSql = (corte: string) => sql`coalesce((
  select cambio.estaba from (
    select d.fecha as fecha, d.creado_en as momento, d.estaba_en_el_puente as estaba
      from inventarios.descartes_de_lineas d
     where d.linea_de_documento_id = ${lineasDeDocumento.id} and d.fecha > ${corte}::date
    union all
    select d.fecha_de_devolucion, d.devuelto_en, false
      from inventarios.descartes_de_lineas d
     where d.linea_de_documento_id = ${lineasDeDocumento.id} and d.fecha_de_devolucion > ${corte}::date
  ) cambio order by cambio.fecha, cambio.momento limit 1), ${lineasDeDocumento.enPuenteDeInventario})`;

/** Las líneas en el puente al corte de los documentos que cuentan y cumplen `filtro`, con lo que les falta. */
const lineasDelPuente = (corte: CorteDelPuente, filtro: SQL) => sql`
  select ${documentos.id} as documento_id, ${documentos.tipo} as tipo, ${documentos.fechaEmision} as fecha,
         ${costoDeLineaAlCorteSql(corte)} - ${aplicadoAlCorteSql(corte.alCorte)} - ${restoDeLineaAlCorteSql(corte.alCorte)} as pendiente
    from ${lineasDeDocumento}
    join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
   where ${estabaEnElPuenteSql(corte.alCorte)} and ${compraQueCuentaEnLaPuente(documentos, corte)}
     and ${filtro}`;

/**
 * La fecha de efecto del documento, la de su partida: la emisión o, si es anterior, el inicio de la empresa (como en
 * Cuentas por pagar). `greatest` ignora el nulo de una empresa sin fecha de inicio.
 */
const conEfectoHasta = ({ alCorte, fechaDeInicio }: CorteDelPuente) =>
  sql`greatest(${documentos.fechaEmision}, ${fechaDeInicio}::date) <= ${alCorte}::date`;

const emitidosHasta = (fecha: string) => sql`${documentos.fechaEmision} <= ${fecha}::date`;

/** Lee toda la empresa activa (la seguridad por empresa limita), sin el alcance por bodega de los documentos. */
export class LecturasParaContabilidadDrizzle implements LecturasParaContabilidad {
  porFacturarAl(fecha: string): Promise<EntradaPorFacturarAlCorte[]> {
    return entradasPorFacturarAl(fecha);
  }

  async proveedoresConPuentePendiente(corte: CorteDelPuente): Promise<string[]> {
    const filas = await deLaConsulta<{ proveedor_id: string }>(sql`
      select distinct de_la_compra.proveedor_id
        from (${lineasDelPuente(corte, conEfectoHasta(corte))}) lineas
        join ${documentos} as de_la_compra on de_la_compra.id = lineas.documento_id
       where lineas.tipo <> 'nota_de_credito' and lineas.pendiente > 0`);
    return filas.map((fila) => fila.proveedor_id);
  }

  async valorPorTipo(fecha: string): Promise<{ tipoDeInventario: string; centavos: bigint }[]> {
    const filas = await deLaConsulta<{ tipo: string; valor: string }>(sql`
      with ultimo as (
        select distinct on (m.articulo_id) m.tipo_de_inventario, m.saldo_valor
          from inventarios.movimientos m where m.vigente and m.fecha <= ${fecha}::date
         order by m.articulo_id, m.fecha desc, m.orden_del_dia desc, m.secuencia desc)
      select tipo_de_inventario as tipo, sum(saldo_valor)::numeric(14,2)::text as valor
        from ultimo group by tipo_de_inventario order by tipo_de_inventario`);
    return filas.map(({ tipo, valor }) => ({ tipoDeInventario: tipo, centavos: aCentavosEnteros(valor) }));
  }

  async pendienteEnElPuente(corte: CorteDelPuente): Promise<bigint> {
    const [fila] = await deLaConsulta<{ monto: string }>(sql`
      select coalesce(sum(case when tipo = 'nota_de_credito' then -pendiente else pendiente end), 0)::numeric(14,2)::text
             as monto from (${lineasDelPuente(corte, conEfectoHasta(corte))}) lineas`);
    return aCentavosEnteros(fila!.monto);
  }

  async estimacionDeDeterioro(fecha: string): Promise<bigint> {
    const [fila] = await deLaConsulta<{ monto: string }>(sql`
      select coalesce(sum(case when clase = 'deterioro' then monto else -monto end), 0)::numeric(14,2)::text as monto
        from inventarios.deterioros where estado = 'vigente' and fecha <= ${fecha}::date`);
    return aCentavosEnteros(fila!.monto);
  }

  /** Mide cuánto lleva facturada la mercadería: va por la fecha de emisión, no por la de efecto. */
  async comprasSinRecibir(cortes: CortesDeComprasSinRecibir): Promise<ComprasSinRecibir | null> {
    const [fila] = await deLaConsulta<{ cantidad: number; desde: string | null }>(sql`
      select count(distinct documento_id)::int as cantidad, min(fecha)::text as desde
        from (${lineasDelPuente(cortes, emitidosHasta(cortes.emitidasHasta))}) lineas
       where tipo <> 'nota_de_credito' and pendiente > 0`);
    return fila?.desde ? { cantidad: fila.cantidad, desde: fila.desde } : null;
  }
}
