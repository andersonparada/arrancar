import { and, eq, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltrosDeEntradasPorFacturar } from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import { cierresDeEntradasPorFacturar as bajas } from './bajas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Lo que de un movimiento `m` sigue sin factura, como `porFacturarDe` del dominio. */
const POR_FACTURAR = sql`m.cantidad
  + coalesce((select sum(d.cantidad) from ${movimientos} d join ${documentos} dd on dd.id = d.documento_id
       where d.movimiento_de_origen_id = m.id and d.vigente
         and dd.clase = 'devolucion_por_facturar' and dd.estado = 'vigente'), 0)
  - coalesce((select sum(l.cantidad) from ${ligados} l where l.movimiento_id = m.id and l.vigente), 0)
  - coalesce((select sum(b.cantidad) from ${bajas} b where b.movimiento_id = m.id and b.vigente), 0)`;

const entradaDe = (columnas: SQL) => sql`select 1 from ${movimientos} m
  where m.documento_id = ${documentos.id} and m.vigente and m.tipo = 'entrada' ${columnas}`;

/** Falta el precio (todavía no entró a la bodega) o falta la factura, como `situacionDe` del dominio. */
const PENDIENTE = sql`(not exists (${entradaDe(sql``)}) or exists (${entradaDe(sql`and ${POR_FACTURAR} > 0`)}))`;

function condiciones({ proveedorId, bodegaId, estado }: FiltrosDeEntradasPorFacturar): SQL | undefined {
  return and(
    eq(documentos.clase, 'entrada_por_facturar'),
    eq(documentos.estado, 'vigente'),
    estado ? eq(documentos.estado, estado) : undefined,
    proveedorId ? eq(documentos.proveedorId, proveedorId) : undefined,
    bodegaId ? eq(documentos.bodegaId, bodegaId) : undefined,
    PENDIENTE,
  );
}

/** Todas las entradas pendientes de las bodegas que el usuario ve, sin tope. */
export async function idsDeEntradasPendientes(filtros: FiltrosDeEntradasPorFacturar): Promise<string[]> {
  const filas = await transaccionEnCurso().select({ id: documentos.id }).from(documentos).where(condiciones(filtros));
  return filas.map((fila) => fila.id);
}

/** Los proveedores que tienen algo pendiente. */
export async function proveedoresConEntradasPendientes(): Promise<string[]> {
  const filas = await transaccionEnCurso()
    .selectDistinct({ id: documentos.proveedorId })
    .from(documentos)
    .where(condiciones({}));
  return filas.map((fila) => fila.id!);
}
