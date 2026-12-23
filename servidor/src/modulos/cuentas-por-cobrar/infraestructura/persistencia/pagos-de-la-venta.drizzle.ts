import { and, asc, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NumeroDeTurnoDto, PagoDeVentaDto } from '../../aplicacion/dto/venta.dto.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { turnos } from './turnos.tablas.js';

const turnoDeLaDevolucion = alias(turnos, 'turno_de_la_devolucion');

/** Cada pago con su medio, el turno donde entró y, si se devolvió desde otro, en cuál, cuándo y con qué referencia. */
function leerFilas(ventaId: string) {
  return transaccionEnCurso()
    .select({
      pago: pagosDeVenta,
      chequeRechazado: sql<boolean>`${conChequeRechazado('pagos_de_venta')}`,
      medio: mediosDePago.nombre,
      turno: { numero: turnos.numero, anioDeNumero: turnos.anioDeNumero },
      devolucion: {
        turnoId: movimientosDeCaja.turnoId,
        referencia: movimientosDeCaja.referencia,
        fecha: sql<string | null>`(${movimientosDeCaja.creadoEn} at time zone 'America/Guatemala')::date::text`,
      },
      turnoDeDevolucion: { numero: turnoDeLaDevolucion.numero, anioDeNumero: turnoDeLaDevolucion.anioDeNumero },
    })
    .from(pagosDeVenta)
    .innerJoin(mediosDePago, eq(mediosDePago.id, pagosDeVenta.medioId))
    .leftJoin(turnos, eq(turnos.id, pagosDeVenta.turnoId))
    .leftJoin(
      movimientosDeCaja,
      and(eq(movimientosDeCaja.pagoDeVentaId, pagosDeVenta.id), eq(movimientosDeCaja.estado, 'vigente')),
    )
    .leftJoin(turnoDeLaDevolucion, eq(turnoDeLaDevolucion.id, movimientosDeCaja.turnoId))
    .where(eq(pagosDeVenta.ventaId, ventaId))
    .orderBy(asc(pagosDeVenta.creadoEn), asc(pagosDeVenta.id));
}

type Fila = Awaited<ReturnType<typeof leerFilas>>[number];

function devueltoDe({ devolucion, turnoDeDevolucion }: Fila): PagoDeVentaDto['devuelto'] {
  if (!devolucion?.turnoId || !devolucion.fecha) return null;
  const { turnoId, fecha, referencia } = devolucion;
  return { fecha, turnoId, referencia, turno: turnoDeDevolucion as NumeroDeTurnoDto };
}

const pagoDto = (fila: Fila): PagoDeVentaDto => ({
  id: fila.pago.id,
  medioId: fila.pago.medioId,
  medio: fila.medio,
  monto: fila.pago.monto,
  recibido: fila.pago.recibido,
  vuelto: fila.pago.vuelto,
  referencia: fila.pago.referencia,
  bancoDelCheque: fila.pago.bancoDelCheque,
  vigente: fila.pago.vigente,
  chequeRechazado: fila.chequeRechazado,
  turno: fila.turno?.numero ? fila.turno : null,
  devuelto: devueltoDe(fila),
  referenciaDeDevolucion: fila.pago.referenciaDeDevolucion,
  recibioLaDevolucion: fila.pago.recibioLaDevolucion,
});

export async function leerPagosDeLaVenta(ventaId: string): Promise<PagoDeVentaDto[]> {
  return (await leerFilas(ventaId)).map(pagoDto);
}
