import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  ComprasSinRecibir,
  LecturasParaContabilidad,
} from '../../aplicacion/puertos/lecturas-para-contabilidad.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import { aplicadoAlCorteSql, costoDeLineaSql } from './sql-de-lineas-de-compra.js';

const deLaConsulta = async <Fila extends Record<string, unknown>>(consulta: ReturnType<typeof sql>) =>
  (await transaccionEnCurso().execute<Fila>(consulta)).rows as Fila[];

/** Las líneas en el puente de documentos vigentes hasta `corte`, con lo que les falta por recibir. */
const lineasDelPuente = (corte: string, emitidasHasta: string) => sql`
  select ${documentos.id} as documento_id, ${documentos.tipo} as tipo, ${documentos.fechaEmision} as fecha,
         ${costoDeLineaSql} - ${aplicadoAlCorteSql(corte)} as pendiente
    from ${lineasDeDocumento}
    join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
   where ${lineasDeDocumento.enPuenteDeInventario} and ${documentos.estado} = 'vigente'
     and ${documentos.fechaEmision} <= ${emitidasHasta}::date`;

/** Lee toda la empresa activa (la seguridad por empresa limita), sin el alcance por bodega de los documentos. */
export class LecturasParaContabilidadDrizzle implements LecturasParaContabilidad {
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

  async pendienteEnElPuente(fecha: string): Promise<bigint> {
    const [fila] = await deLaConsulta<{ monto: string }>(sql`
      select coalesce(sum(case when tipo = 'nota_de_credito' then -pendiente else pendiente end), 0)::numeric(14,2)::text
             as monto from (${lineasDelPuente(fecha, fecha)}) lineas`);
    return aCentavosEnteros(fila!.monto);
  }

  async estimacionDeDeterioro(fecha: string): Promise<bigint> {
    const [fila] = await deLaConsulta<{ monto: string }>(sql`
      select coalesce(sum(case when clase = 'deterioro' then monto else -monto end), 0)::numeric(14,2)::text as monto
        from inventarios.deterioros where estado = 'vigente' and fecha <= ${fecha}::date`);
    return aCentavosEnteros(fila!.monto);
  }

  async comprasSinRecibir(emitidasHasta: string): Promise<ComprasSinRecibir | null> {
    const [fila] = await deLaConsulta<{ cantidad: number; desde: string | null }>(sql`
      select count(distinct documento_id)::int as cantidad, min(fecha)::text as desde
        from (${lineasDelPuente(emitidasHasta, emitidasHasta)}) lineas
       where tipo <> 'nota_de_credito' and pendiente > 0`);
    return fila?.desde ? { cantidad: fila.cantidad, desde: fila.desde } : null;
  }
}
