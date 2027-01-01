import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CompraPagadaDto,
  FiltroDeCompras,
  ListaDeComprasPagadas,
  ResumenDePagos,
} from '../../aplicacion/puertos/puertos-de-pagos.js';
import type { SituacionDePago } from '../../dominio/calculo-de-pago.js';
import type { PagoEnLaLista } from '../../aplicacion/dto/documento-listado.dto.js';
import { comprasConSaldo } from './compras-con-saldo.sql.js';
import { documentos } from './documentos.tablas.js';

const situacion = sql`case when c.por_aclarar then 'por_aclarar' when c.saldo < 0 then 'le_deben'
  when c.saldo > 0 then 'sin_pagar' else 'pagada' end`;

/** El filtro por situación del pago de la lista de documentos; solo hay situación en «Compras ya pagadas». */
export const documentosEnSituacion = (buscada: SituacionDePago): SQL => sql`${documentos.id} in (
  with ${comprasConSaldo()} select c.id from compras c where c.estado <> 'anulado' and ${situacion} = ${buscada})`;

function condiciones({ mes, forma, usuarioId, situacion: buscada, sinBancarizar }: FiltroDeCompras): SQL {
  const partes = [sql`c.estado <> 'anulado'`];
  const dia = sql`coalesce(c.fecha_de_pago, c.fecha_emision)`;
  if (mes) partes.push(sql`date_trunc('month', ${dia}) = date_trunc('month', ${mes}::date)`);
  if (forma) partes.push(sql`c.forma = ${forma}`);
  if (usuarioId) partes.push(sql`c.usuario_id = ${usuarioId}`);
  if (buscada) partes.push(sql`${situacion} = ${buscada}`);
  if (sinBancarizar) partes.push(sql`c.sin_bancarizar`);
  return sql.join(partes, sql` and `);
}

export class ListaDeComprasPagadasDrizzle implements ListaDeComprasPagadas, ResumenDePagos {
  async deDocumentos(documentoIds: readonly string[]): Promise<Map<string, PagoEnLaLista>> {
    if (documentoIds.length === 0) return new Map();
    const ids = sql.join(
      documentoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute(sql`
      with ${comprasConSaldo()}
      select c.id, c.forma, ${situacion} as situacion from compras c where c.id in (${ids})`);
    const filas = rows as unknown as (PagoEnLaLista & { id: string })[];
    return new Map(filas.map(({ id, forma, situacion: estado }) => [id, { forma, situacion: estado }]));
  }

  async listar(filtro: FiltroDeCompras): Promise<CompraPagadaDto[]> {
    const { rows } = await transaccionEnCurso().execute(sql`
      with ${comprasConSaldo()}
      select c.id as "documentoId", c.proveedor_id as "proveedorId", c.nombre_emisor as "proveedorNombre", c.serie,
             c.numero, c.fecha_emision::text as "fechaEmision", c.fecha_de_pago::text as "fechaDePago", c.forma,
             c.usuario_id as "usuarioId", nullif(trim(concat(u.nombres, ' ', u.apellidos)), '') as "usuarioNombre",
             c.total::numeric(14,2)::text as total,
             c.saldo::numeric(14,2)::text as saldo, ${situacion} as situacion, c.sin_bancarizar as "sinBancarizar",
             c.efectivo_sin_salida as "efectivoSinSalida"
        from compras c
        left join core.usuarios u on u.id = c.usuario_id::uuid
       where ${condiciones(filtro)}
       order by c.fecha_emision desc, c.numero`);
    return rows as unknown as CompraPagadaDto[];
  }
}
