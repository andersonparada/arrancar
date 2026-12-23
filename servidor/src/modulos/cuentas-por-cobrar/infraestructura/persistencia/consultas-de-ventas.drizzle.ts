import { and, asc, eq, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { LineaDeVentaDto, PagoDeVentaDto, VentaDto } from '../../aplicacion/dto/venta.dto.js';
import type { ConsultasDeVentas } from '../../aplicacion/puertos/puertos-de-ventas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

type Fila = typeof ventas.$inferSelect;

/** Dónde, cuándo y a quién se vendió. */
const identidad = (venta: Fila, vendidaPorUsuario: string) => ({
  id: venta.id,
  cajaId: venta.cajaId,
  turnoId: venta.turnoId,
  formaId: venta.formaId,
  clase: venta.clase,
  numero: venta.numero,
  anioDeNumero: venta.anioDeNumero,
  numeroImpreso: venta.numeroImpreso,
  vendidaEn: venta.vendidaEn.toISOString(),
  fecha: venta.fecha,
  entrega: venta.entrega,
  clienteId: venta.clienteId,
  nombreDelCliente: venta.nombreDelCliente,
  vendidaPor: venta.vendidaPor,
  vendidaPorUsuario,
});

/** Cuánto, con qué condición y en qué estado quedó. */
const resultado = (venta: Fila) => ({
  condicion: venta.condicion,
  subtotal: venta.subtotal,
  descuento: venta.descuento,
  total: venta.total,
  motivoDeControl: venta.motivoDeControl,
  motivoDeControlTexto: venta.motivoDeControlTexto,
  estado: venta.estado,
  fechaDeAnulacion: venta.fechaDeAnulacion,
  motivoDeAnulacion: venta.motivoDeAnulacion,
});

/** Lo que la pantalla ve de la cabecera de una venta; nunca el costo ni los datos de control internos. */
const cabecera = (venta: Fila, vendedor: string): Omit<VentaDto, 'lineas' | 'pagos'> => ({
  ...identidad(venta, vendedor),
  ...resultado(venta),
});

/** La seguridad por alcance de la caja limita lo que se ve; en la caja directa, cada quien ve sus ventas. */
export class ConsultasDeVentasDrizzle implements ConsultasDeVentas {
  async obtener(ventaId: string): Promise<VentaDto> {
    const [venta] = await transaccionEnCurso().select().from(ventas).where(eq(ventas.id, ventaId));
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const vendedor = await this.nombreDeUsuario(venta.vendidaPor);
    return { ...cabecera(venta, vendedor), lineas: await this.lineas(ventaId), pagos: await this.pagos(ventaId) };
  }

  /** El nombre de usuario de quien vendió: el id interno no se muestra. */
  private async nombreDeUsuario(usuarioId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ usuario: usuarios.usuario })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId));
    return fila?.usuario ?? '';
  }

  private async lineas(ventaId: string): Promise<LineaDeVentaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.ventaId, ventaId))
      .orderBy(asc(lineasDeVenta.orden));
    return filas.map((fila) => ({
      id: fila.id,
      orden: fila.orden,
      lineaDeComboId: fila.lineaDeComboId,
      productoId: fila.productoId,
      descripcion: fila.descripcion,
      tipo: fila.tipo,
      descarga: fila.descarga,
      cantidad: fila.cantidad,
      precioUnitario: fila.precioUnitario,
      descuento: fila.descuento,
      total: fila.total,
      claseFiscal: fila.claseFiscal,
      estadoDeDescarga: fila.estadoDeDescarga,
    }));
  }

  private async pagos(ventaId: string): Promise<PagoDeVentaDto[]> {
    return (await leerPagos(ventaId)).map(pagoDto);
  }
}

/** Cada pago con su medio y, si se devolvió desde otro turno, en cuál y cuándo. */
function leerPagos(ventaId: string) {
  return transaccionEnCurso()
    .select({
      pago: pagosDeVenta,
      medio: mediosDePago.nombre,
      turnoId: movimientosDeCaja.turnoId,
      fecha: sql<string | null>`(${movimientosDeCaja.creadoEn} at time zone 'America/Guatemala')::date::text`,
    })
    .from(pagosDeVenta)
    .innerJoin(mediosDePago, eq(mediosDePago.id, pagosDeVenta.medioId))
    .leftJoin(
      movimientosDeCaja,
      and(eq(movimientosDeCaja.pagoDeVentaId, pagosDeVenta.id), eq(movimientosDeCaja.estado, 'vigente')),
    )
    .where(eq(pagosDeVenta.ventaId, ventaId))
    .orderBy(asc(pagosDeVenta.creadoEn), asc(pagosDeVenta.id));
}

const pagoDto = ({ pago, medio, turnoId, fecha }: Awaited<ReturnType<typeof leerPagos>>[number]): PagoDeVentaDto => ({
  id: pago.id,
  medioId: pago.medioId,
  medio,
  monto: pago.monto,
  recibido: pago.recibido,
  vuelto: pago.vuelto,
  referencia: pago.referencia,
  bancoDelCheque: pago.bancoDelCheque,
  vigente: pago.vigente,
  devuelto: fecha && turnoId ? { fecha, turnoId } : null,
});
