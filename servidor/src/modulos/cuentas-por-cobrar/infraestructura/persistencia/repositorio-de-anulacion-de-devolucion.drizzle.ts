import { and, eq, isNotNull } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeDevolucion,
  DevolucionPorAnular,
  LoMovidoPorLaDevolucion,
  RepositorioDeAnulacionDeDevolucion,
} from '../../aplicacion/puertos/puertos-de-anulacion-de-devolucion.js';
import { devolucionesDeVenta, lineasDeDevolucion } from './devoluciones-de-venta.tablas.js';
import { devoluciones } from './devoluciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { insumosDevueltos } from './insumos-devueltos.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

async function saldoDe(devolucionId: string): Promise<LoMovidoPorLaDevolucion['saldo']> {
  const [fila] = await transaccionEnCurso()
    .select({ id: devoluciones.id, movimientoId: devoluciones.movimientoId })
    .from(devoluciones)
    .where(and(eq(devoluciones.devolucionDeVentaId, devolucionId), eq(devoluciones.estado, 'vigente')));
  return fila ?? null;
}

async function movimientoDe(devolucionId: string): Promise<string | null> {
  const [fila] = await transaccionEnCurso()
    .select({ id: movimientosDeCaja.id })
    .from(movimientosDeCaja)
    .where(and(eq(movimientosDeCaja.devolucionDeVentaId, devolucionId), eq(movimientosDeCaja.estado, 'vigente')));
  return fila?.id ?? null;
}

async function abonoDe(devolucionId: string): Promise<string | null> {
  const [fila] = await transaccionEnCurso()
    .select({ id: documentosDeCartera.id })
    .from(documentosDeCartera)
    .where(and(eq(documentosDeCartera.devolucionDeVentaId, devolucionId), eq(documentosDeCartera.estado, 'vigente')));
  return fila?.id ?? null;
}

async function filasEnElKardexDe(devolucionId: string): Promise<string[]> {
  const filas = await transaccionEnCurso()
    .select({ id: lineasDeDevolucion.id })
    .from(lineasDeDevolucion)
    .where(
      and(eq(lineasDeDevolucion.devolucionId, devolucionId), isNotNull(lineasDeDevolucion.documentoDeInventarioId)),
    );
  return filas.map(({ id }) => id);
}

async function insumosDe(devolucionId: string): Promise<{ id: string; perdido: boolean }[]> {
  const filas = await transaccionEnCurso()
    .select({ id: insumosDevueltos.id, destino: lineasDeDevolucion.destinoDeReceta })
    .from(insumosDevueltos)
    .innerJoin(lineasDeDevolucion, eq(lineasDeDevolucion.id, insumosDevueltos.lineaDeDevolucionId))
    .where(eq(lineasDeDevolucion.devolucionId, devolucionId));
  return filas.map(({ id, destino }) => ({ id, perdido: destino === 'perdido' }));
}

/** Lo que la anulación de una devolución de venta lee y escribe de ella. */
export class RepositorioDeAnulacionDeDevolucionDrizzle implements RepositorioDeAnulacionDeDevolucion {
  async bloquear(id: string): Promise<DevolucionPorAnular | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(devolucionesDeVenta)
      .where(eq(devolucionesDeVenta.id, id))
      .for('update');
    if (!fila) return null;
    return {
      ...{ id: fila.id, ventaId: fila.ventaId, cajaId: fila.cajaId, claseDeCaja: fila.claseDeCaja },
      ...{ clase: fila.clase, estado: fila.estado, certificacionId: fila.certificacionId, fecha: fila.fecha },
      totalCentavos: aCentavos(fila.total),
      entregadoCentavos: aCentavos(fila.entregado),
      aFavorCentavos: aCentavos(fila.aFavor),
    };
  }

  async loMovido(devolucionId: string): Promise<LoMovidoPorLaDevolucion> {
    const insumos = await insumosDe(devolucionId);
    return {
      saldo: await saldoDe(devolucionId),
      movimientoDeCajaId: await movimientoDe(devolucionId),
      abonoId: await abonoDe(devolucionId),
      filasEnElKardex: [...(await filasEnElKardexDe(devolucionId)), ...insumos.map(({ id }) => id)],
      perdidas: insumos.filter(({ perdido }) => perdido).map(({ id }) => id),
    };
  }

  async anular(id: string, { anuladoPor, motivo, fecha, autorizacionId }: AnulacionDeDevolucion): Promise<void> {
    await transaccionEnCurso()
      .update(devolucionesDeVenta)
      .set({
        ...{ estado: 'anulada', fechaDeAnulacion: fecha, anuladoPor, motivoDeAnulacion: motivo },
        ...{ autorizacionDeAnulacionId: autorizacionId, anuladoEn: new Date(), actualizadoEn: new Date() },
      })
      .where(eq(devolucionesDeVenta.id, id));
  }
}
