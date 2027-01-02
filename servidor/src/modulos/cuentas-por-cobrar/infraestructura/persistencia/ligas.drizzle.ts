import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { VentaPorLigar } from '../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type {
  DiaConSuLimite,
  FilaDelDia,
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

interface FilaDeUnDia extends Record<string, unknown> {
  venta_id: string | null;
  numero: string | null;
  caja_id: string | null;
  caja: string | null;
  localidad_id: string | null;
  total_centavos: string;
  entra: boolean;
  marcada: boolean;
  visible: boolean;
}

const aFilaDelDia = ({ venta_id, caja_id, localidad_id, total_centavos, ...fila }: FilaDeUnDia): FilaDelDia => ({
  ...fila,
  ventaId: venta_id,
  cajaId: caja_id,
  localidadId: localidad_id,
  totalCentavos: Number(total_centavos),
});

const arreglo = (ids: readonly string[]) =>
  sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]`;

/** Buscar, bloquear y escribir van por funciones `security definer`: quien registra en el libro puede no tener la caja. */
export class LigasDrizzle implements RepositorioDeLigas {
  async porLigar(filtro: FiltroDeVentasPorLigar): Promise<VentaHallada[]> {
    const { clienteId, totalCentavos, fecha, dias, maximo } = filtro;
    const total = totalCentavos === null ? null : (totalCentavos / 100).toFixed(2);
    const { rows } = await transaccionEnCurso().execute<FilaPorLigar>(sql`
      select venta_id, numero, fecha::text as fecha, total_centavos, fiada, motivo, del_cliente
      from cuentas_por_cobrar.ventas_por_ligar(
        ${clienteId}::uuid, ${total}::numeric, ${fecha}::date, ${dias}::integer, ${maximo}::integer)`);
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
    return new Set((await this.cajasDe(ventaIds)).keys());
  }

  async cajasDe(ventaIds: readonly string[]): Promise<Map<string, string>> {
    if (ventaIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: ventas.id, cajaId: ventas.cajaId })
      .from(ventas)
      // Un solo parámetro con el arreglo: PostgreSQL no admite más de 65,535 en una consulta.
      .where(sql`${ventas.id} = any(${sql.param([...ventaIds])}::uuid[])`);
    return new Map(filas.map(({ id, cajaId }) => [id, cajaId]));
  }

  async delDia(dia: string, limiteCentavos: number): Promise<FilaDelDia[]> {
    const limite = (limiteCentavos / 100).toFixed(2);
    const { rows } = await transaccionEnCurso().execute<FilaDeUnDia>(sql`
      select venta_id, numero, caja_id, caja, localidad_id, total_centavos, entra, marcada, visible
      from cuentas_por_cobrar.ventas_del_dia_sin_factura(${dia}::date, ${limite}::numeric)`);
    return rows.map(aFilaDelDia);
  }

  async deVariosDias(dias: readonly DiaConSuLimite[]): Promise<(FilaDelDia & { dia: string })[]> {
    if (dias.length === 0) return [];
    const fechas = sql.param(dias.map(({ dia }) => dia));
    const limites = sql.param(dias.map(({ limiteCentavos }) => (limiteCentavos / 100).toFixed(2)));
    const { rows } = await transaccionEnCurso().execute<FilaDeUnDia & { dia: string }>(sql`
      select pedido.dia::text as dia, v.venta_id, v.numero, v.caja_id, v.caja, v.localidad_id, v.total_centavos,
        v.entra, v.marcada, v.visible
      from unnest(${fechas}::date[], ${limites}::numeric[]) as pedido(dia, limite)
      cross join lateral cuentas_por_cobrar.ventas_del_dia_sin_factura(pedido.dia, pedido.limite) v`);
    return rows.map(({ dia, ...fila }) => ({ dia, ...aFilaDelDia(fila) }));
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

  async guardarDelDia(
    documentoId: string,
    ventaIds: readonly string[],
    { fecha, motivo }: { fecha: string; motivo: string | null },
  ): Promise<string> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
      select cuentas_por_cobrar.guardar_factura_del_dia(
        ${documentoId}::uuid, ${arreglo(ventaIds)}, ${fecha}::date, ${motivo}::text) as id`);
    return rows[0]!.id;
  }

  async soltar(documentoId: string, motivo: string): Promise<{ id: string; anterior: unknown } | null> {
    const { rows } = await transaccionEnCurso().execute<{ regularizacion_id: string; anterior: unknown }>(sql`
      select regularizacion_id, anterior from cuentas_por_cobrar.soltar_regularizacion(${documentoId}::uuid, ${motivo})`);
    return rows[0] ? { id: rows[0].regularizacion_id, anterior: rows[0].anterior } : null;
  }
}
