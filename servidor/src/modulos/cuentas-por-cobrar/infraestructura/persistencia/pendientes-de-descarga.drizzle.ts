import { and, asc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EstadoPorDescargar, LineaPorDescargar } from '../../aplicacion/dto/por-descargar.dto.js';
import type { PendientesDeDescarga } from '../../aplicacion/puertos/puertos-de-pendientes.js';
import { cajas } from './cajas.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { lotesDeLineaDeVenta } from './lotes-de-linea-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

/** La de la venta o, si se entregó después, la de la entrega. Solo lo entregado tiene líneas por descargar. */
const fechaDeDescarga = sql<string>`${ventas.fechaDeEntrega}::text`;

const columnas = {
  lineaId: lineasDeVenta.id,
  ventaId: ventas.id,
  numeroImpreso: ventas.numeroImpreso,
  fecha: ventas.fecha,
  fechaDeDescarga,
  cajaId: cajas.id,
  caja: cajas.nombre,
  bodegaId: cajas.bodegaId,
  productoId: lineasDeVenta.productoId,
  descripcion: lineasDeVenta.descripcion,
  articuloId: sql<string>`${lineasDeVenta.articuloId}`,
  descarga: sql<'existencia' | 'receta'>`${lineasDeVenta.descarga}`,
  cantidad: lineasDeVenta.cantidad,
  total: lineasDeVenta.total,
  clienteId: ventas.clienteId,
  nombreDelCliente: ventas.nombreDelCliente,
  vendidaPor: ventas.vendidaPor,
};

/** Una línea anulada estuvo pendiente si se entregó, descargaba y quedó en `no_aplica`. */
const delEstado = {
  pendiente: and(eq(ventas.estado, 'vigente'), eq(lineasDeVenta.estadoDeDescarga, 'pendiente')),
  sin_descargar: and(
    eq(ventas.estado, 'anulada'),
    isNotNull(ventas.fechaDeEntrega),
    ne(lineasDeVenta.descarga, 'ninguna'),
    eq(lineasDeVenta.estadoDeDescarga, 'no_aplica'),
  ),
} as const;

const consulta = () =>
  transaccionEnCurso()
    .select(columnas)
    .from(lineasDeVenta)
    .innerJoin(ventas, eq(ventas.id, lineasDeVenta.ventaId))
    .innerJoin(cajas, eq(cajas.id, ventas.cajaId));

/** Agrega a cada línea el lote que se eligió al venderla o entregarla. */
async function conLotesVendidos(filas: Omit<LineaPorDescargar, 'lotesVendidos'>[]): Promise<LineaPorDescargar[]> {
  if (filas.length === 0) return [];
  const lotes = await transaccionEnCurso()
    .select({
      lineaId: lotesDeLineaDeVenta.lineaId,
      loteId: lotesDeLineaDeVenta.loteId,
      cantidad: lotesDeLineaDeVenta.cantidad,
    })
    .from(lotesDeLineaDeVenta)
    .where(
      inArray(
        lotesDeLineaDeVenta.lineaId,
        filas.map((fila) => fila.lineaId),
      ),
    );
  return filas.map((fila) => ({
    ...fila,
    lotesVendidos: lotes
      .filter((lote) => lote.lineaId === fila.lineaId)
      .map(({ loteId, cantidad }) => ({ loteId, cantidad })),
  }));
}

export class PendientesDeDescargaDrizzle implements PendientesDeDescarga {
  async listar(estado: EstadoPorDescargar, limite: number): Promise<LineaPorDescargar[]> {
    return conLotesVendidos(
      await consulta()
        .where(delEstado[estado])
        .orderBy(asc(ventas.fecha), asc(ventas.vendidaEn), asc(lineasDeVenta.orden))
        .limit(limite),
    );
  }

  /** Primero la venta (quien anula la bloquea igual) y después la línea. */
  async bloquear(lineaId: string): Promise<LineaPorDescargar | null> {
    const tx = transaccionEnCurso();
    const [linea] = await tx
      .select({ ventaId: lineasDeVenta.ventaId })
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.id, lineaId));
    if (!linea) return null;
    await tx.select({ id: ventas.id }).from(ventas).where(eq(ventas.id, linea.ventaId)).for('share');
    await tx.select({ id: lineasDeVenta.id }).from(lineasDeVenta).where(eq(lineasDeVenta.id, lineaId)).for('update');
    const filas = await consulta().where(and(eq(lineasDeVenta.id, lineaId), delEstado.pendiente));
    const [fila] = await conLotesVendidos(filas);
    return fila ?? null;
  }

  async marcarDescargada(lineaId: string, salida: { documentoId: string; costo: string | null }): Promise<void> {
    await transaccionEnCurso()
      .update(lineasDeVenta)
      .set({
        estadoDeDescarga: 'hecha',
        documentoDeInventarioId: salida.documentoId,
        costoAlRegistrar: salida.costo,
      })
      .where(eq(lineasDeVenta.id, lineaId));
  }

  async pendientesDelMes(periodo: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select cuentas_por_cobrar.descargas_pendientes_hasta(
        (${periodo}::date + interval '1 month' - interval '1 day')::date) as n`);
    return (rows[0] as { n: number }).n;
  }
}
