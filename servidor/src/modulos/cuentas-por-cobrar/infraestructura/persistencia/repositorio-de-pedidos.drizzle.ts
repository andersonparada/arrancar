import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DatosDeLaEntrega,
  PedidoPendiente,
  PedidoPorEntregar,
  RepositorioDePedidos,
} from '../../aplicacion/puertos/puertos-de-pedidos.js';
import type { PagoParaGuardar, LoteParaGuardar } from '../../aplicacion/puertos/puertos-de-ventas.js';
import type { MotivoAdmitido } from '../../dominio/motivo-y-fecha-de-venta.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { lotesDeLineaDeVenta } from './lotes-de-linea-de-venta.tablas.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

const COLUMNAS = {
  id: ventas.id,
  estado: ventas.estado,
  entrega: ventas.entrega,
  clase: ventas.clase,
  estadoFiscal: ventas.estadoFiscal,
  condicion: ventas.condicion,
  cajaId: ventas.cajaId,
  claseDeCaja: ventas.claseDeCaja,
  vendidaPor: ventas.vendidaPor,
  clienteId: ventas.clienteId,
  numeroImpreso: ventas.numeroImpreso,
  total: ventas.total,
  nombreDelCliente: ventas.nombreDelCliente,
  formaId: ventas.formaId,
  fecha: ventas.fecha,
  descuento: ventas.descuento,
  inscritaAlVender: ventas.inscritaAlVender,
  regimenIva: ventas.regimenIva,
  regimenIsr: ventas.regimenIsr,
  fotoFiscal: ventas.fotoFiscal,
  motivoDeControl: ventas.motivoDeControl,
  motivoDeControlTexto: ventas.motivoDeControlTexto,
};

/** Los lotes elegidos al entregar, con la empresa y la caja de su venta. */
async function agregarLotes(ventaId: string, lotes: readonly LoteParaGuardar[]): Promise<void> {
  if (lotes.length === 0) return;
  const tx = transaccionEnCurso();
  const [venta] = await tx
    .select({ empresaId: ventas.empresaId, cajaId: ventas.cajaId })
    .from(ventas)
    .where(eq(ventas.id, ventaId));
  await tx.insert(lotesDeLineaDeVenta).values(lotes.map((lote) => ({ ...lote, ...venta! })));
}

/** Tope de la lista: un mostrador no maneja más pedidos abiertos que estos. */
const MAXIMO_DE_PEDIDOS = 200;

export class RepositorioDePedidosDrizzle implements RepositorioDePedidos {
  async pendientes(): Promise<PedidoPendiente[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: ventas.id,
        cajaId: ventas.cajaId,
        numeroImpreso: ventas.numeroImpreso,
        fecha: ventas.fecha,
        nombreDelCliente: ventas.nombreDelCliente,
        condicion: ventas.condicion,
        total: ventas.total,
      })
      .from(ventas)
      .where(and(eq(ventas.entrega, 'pendiente'), eq(ventas.estado, 'vigente')))
      .orderBy(asc(ventas.fecha), asc(ventas.numeroImpreso))
      .limit(MAXIMO_DE_PEDIDOS);
    const pedidos: PedidoPendiente[] = [];
    for (const fila of filas) pedidos.push({ ...fila, anticipado: deCentavos(await this.pagado(fila.id)) });
    return pedidos;
  }

  async bloquear(ventaId: string): Promise<PedidoPorEntregar | null> {
    const [venta] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(ventas)
      .where(eq(ventas.id, ventaId))
      .for('update');
    if (!venta) return null;
    return {
      ...venta,
      numeroImpreso: venta.numeroImpreso ?? '',
      motivoDeControl: venta.motivoDeControl as MotivoAdmitido | null,
      fotoFiscal: venta.fotoFiscal as Record<string, unknown>,
      lineas: await this.lineas(ventaId),
      pagadoEnCentavos: await this.pagado(ventaId),
    };
  }

  async entregar(ventaId: string, { lineas, lotes, ...datos }: DatosDeLaEntrega): Promise<void> {
    await transaccionEnCurso()
      .update(ventas)
      .set({ ...datos, entrega: 'entregada', actualizadoEn: new Date() })
      .where(eq(ventas.id, ventaId));
    for (const linea of lineas) {
      await transaccionEnCurso()
        .update(lineasDeVenta)
        .set({
          estadoDeDescarga: linea.estado,
          costoAlRegistrar: linea.costo,
          documentoDeInventarioId: linea.documentoDeInventarioId,
        })
        .where(eq(lineasDeVenta.id, linea.id));
    }
    await agregarLotes(ventaId, lotes);
  }

  async agregarPagos(
    pedido: PedidoPorEntregar,
    turnoId: string | null,
    pagos: readonly PagoParaGuardar[],
  ): Promise<void> {
    const { empresaId } = contextoEnCurso();
    const { id: ventaId, cajaId, claseDeCaja } = pedido;
    await transaccionEnCurso()
      .insert(pagosDeVenta)
      .values(pagos.map((pago) => ({ ...pago, ventaId, empresaId, cajaId, turnoId, claseDeCaja })));
  }

  private async lineas(ventaId: string): Promise<PedidoPorEntregar['lineas']> {
    return transaccionEnCurso()
      .select({
        id: lineasDeVenta.id,
        productoId: lineasDeVenta.productoId,
        orden: lineasDeVenta.orden,
        descripcion: lineasDeVenta.descripcion,
        descarga: lineasDeVenta.descarga,
        articuloId: lineasDeVenta.articuloId,
        cantidad: lineasDeVenta.cantidad,
        tipo: lineasDeVenta.tipo,
        claseFiscal: lineasDeVenta.claseFiscal,
        conceptoDeIngresoId: lineasDeVenta.conceptoDeIngresoId,
        total: lineasDeVenta.total,
        lineaDeComboId: lineasDeVenta.lineaDeComboId,
      })
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.ventaId, ventaId))
      .orderBy(asc(lineasDeVenta.orden));
  }

  /** Lo anticipado que todavía cuenta: un cheque rechazado deja de contar y al entregar se cobra completo. */
  private async pagado(ventaId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`coalesce(sum(${pagosDeVenta.monto}), 0)::text` })
      .from(pagosDeVenta)
      .where(
        and(
          eq(pagosDeVenta.ventaId, ventaId),
          eq(pagosDeVenta.vigente, true),
          sql`not ${conChequeRechazado('pagos_de_venta')}`,
        ),
      );
    return aCentavos(fila?.total ?? '0');
  }
}
