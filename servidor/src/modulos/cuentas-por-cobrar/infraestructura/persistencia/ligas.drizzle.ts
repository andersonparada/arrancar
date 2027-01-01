import { inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { VentaPorLigar } from '../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type {
  FiltroDeVentasPorLigar,
  RepositorioDeLigas,
  VentaHallada,
  VentaParaLigar,
} from '../../aplicacion/puertos/puertos-de-ligas.js';
import { ventas } from './ventas.tablas.js';

interface FilaPorLigar extends Record<string, unknown> {
  venta_id: string;
  numero: string;
  fecha: string;
  total_centavos: string;
  fiada: boolean;
  motivo: VentaPorLigar['motivo'];
  del_cliente: boolean;
}

const arreglo = (ids: readonly string[]) =>
  sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]`;

/** Buscar, bloquear y escribir van por funciones `security definer`: quien registra en el libro puede no tener la caja. */
export class LigasDrizzle implements RepositorioDeLigas {
  async porLigar({ clienteId, totalCentavos, fecha, dias }: FiltroDeVentasPorLigar): Promise<VentaHallada[]> {
    const total = totalCentavos === null ? null : (totalCentavos / 100).toFixed(2);
    const { rows } = await transaccionEnCurso().execute<FilaPorLigar>(sql`
      select venta_id, numero, fecha::text as fecha, total_centavos, fiada, motivo, del_cliente
      from cuentas_por_cobrar.ventas_por_ligar(${clienteId}::uuid, ${total}::numeric, ${fecha}::date, ${dias}::integer)`);
    return rows.map((fila) => ({
      ventaId: fila.venta_id,
      numero: fila.numero,
      fecha: fila.fecha,
      totalCentavos: Number(fila.total_centavos),
      condicion: fila.fiada ? 'fiada' : 'contado',
      motivo: fila.motivo,
      delCliente: fila.del_cliente,
    }));
  }

  async visibles(ventaIds: readonly string[]): Promise<Set<string>> {
    if (ventaIds.length === 0) return new Set();
    const filas = await transaccionEnCurso()
      .select({ id: ventas.id })
      .from(ventas)
      .where(inArray(ventas.id, [...ventaIds]));
    return new Set(filas.map(({ id }) => id));
  }

  async delDia(fecha: string): Promise<{ cuantas: number; totalCentavos: number }> {
    const { rows } = await transaccionEnCurso().execute<{ cuantas: number; total_centavos: string }>(
      sql`select cuantas, total_centavos from cuentas_por_cobrar.ventas_del_dia_sin_factura(${fecha}::date)`,
    );
    return { cuantas: rows[0]!.cuantas, totalCentavos: Number(rows[0]!.total_centavos) };
  }

  async paraLigar(ventaIds: readonly string[]): Promise<VentaParaLigar[]> {
    const { rows } = await transaccionEnCurso().execute<{ venta: Record<string, unknown> }>(
      sql`select venta from cuentas_por_cobrar.ventas_para_ligar(${arreglo(ventaIds)})`,
    );
    return rows.map(({ venta: { id, ...venta } }) => ({ ...venta, ventaId: id }) as unknown as VentaParaLigar);
  }

  async guardar(documentoId: string, ventaIds: readonly string[], fecha: string): Promise<string> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
      select cuentas_por_cobrar.guardar_regularizacion(${documentoId}::uuid, ${arreglo(ventaIds)}, ${fecha}::date) as id`);
    return rows[0]!.id;
  }

  async soltar(documentoId: string, motivo: string): Promise<{ id: string; anterior: unknown } | null> {
    const { rows } = await transaccionEnCurso().execute<{ regularizacion_id: string; anterior: unknown }>(sql`
      select regularizacion_id, anterior from cuentas_por_cobrar.soltar_regularizacion(${documentoId}::uuid, ${motivo})`);
    return rows[0] ? { id: rows[0].regularizacion_id, anterior: rows[0].anterior } : null;
  }
}
