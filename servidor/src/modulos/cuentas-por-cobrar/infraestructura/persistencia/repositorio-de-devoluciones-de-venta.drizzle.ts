import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DevolucionDeVentaNueva,
  DevolucionVigente,
  InsumoDevueltoNuevo,
  LineaDeDevolucionNueva,
  RepositorioDeDevolucionesDeVenta,
  VentaPorDevolver,
} from '../../aplicacion/puertos/puertos-de-devoluciones-de-venta.js';
import type { DevolucionDeVentaDto } from '../../aplicacion/dto/devolucion-de-venta.dto.js';
import type { LineaVendida } from '../../dominio/devolucion-de-venta.js';
import type { DestinoDeLoHecho } from '../../dominio/insumos-de-devolucion.js';
import type { BajasDeLaDeuda } from '../../dominio/venta-por-devolver.js';
import { bajasDeLaDeudaDe } from './bajas-de-la-deuda.consulta.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { devolucionesDeVenta, lineasDeDevolucion } from './devoluciones-de-venta.tablas.js';
import { insumosDevueltos } from './insumos-devueltos.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { lineasVendidasDe } from './lineas-vendidas.consulta.js';
import { ventas } from './ventas.tablas.js';

const COLUMNAS_DE_LA_VENTA = {
  id: ventas.id,
  clase: ventas.clase,
  estado: ventas.estado,
  estadoFiscal: ventas.estadoFiscal,
  entrega: ventas.entrega,
  cajaId: ventas.cajaId,
  claseDeCaja: ventas.claseDeCaja,
  fecha: ventas.fecha,
  total: ventas.total,
  clienteId: ventas.clienteId,
  nombreDelCliente: ventas.nombreDelCliente,
  cargoId: ventas.cargoId,
  numeroImpreso: sql<string | null>`coalesce(${ventas.numeroImpreso}, ${ventas.fotoFiscal}->>'numeroDeFactura')`,
  inscrita: ventas.inscritaAlVender,
  regimenIva: ventas.regimenIva,
  certificacionId: ventas.certificacionId,
};

const consultaDeVenta = (ventaId: string) =>
  transaccionEnCurso().select(COLUMNAS_DE_LA_VENTA).from(ventas).where(eq(ventas.id, ventaId));

function aVenta(filas: Awaited<ReturnType<typeof consultaDeVenta>>): VentaPorDevolver | null {
  const [fila] = filas;
  if (!fila) return null;
  const { entrega, total, ...resto } = fila;
  return { ...resto, entregada: entrega === 'entregada', totalCentavos: aCentavos(total) };
}

type FilaDeDevolucion = typeof devolucionesDeVenta.$inferSelect;

const comoDto = (
  fila: FilaDeDevolucion,
  { lineas, fechaDeLaNota }: Pick<DevolucionDeVentaDto, 'lineas' | 'fechaDeLaNota'>,
): DevolucionDeVentaDto => ({
  id: fila.id,
  ventaId: fila.ventaId,
  numero: fila.numero,
  anioDeNumero: fila.anioDeNumero,
  fecha: fila.fecha,
  clase: fila.clase,
  total: fila.total,
  aLaDeuda: fila.aLaDeuda,
  entregado: fila.entregado,
  aFavor: fila.aFavor,
  referencia: fila.referencia,
  recibidoPor: fila.recibidoPor,
  motivo: fila.motivo,
  estado: fila.estado,
  fechaDeAnulacion: fila.fechaDeAnulacion,
  motivoDeAnulacion: fila.motivoDeAnulacion,
  fechaDeLaNota,
  lineas,
});

const lineasDevueltasDe = (ids: string[]) =>
  transaccionEnCurso()
    .select({
      devolucionId: lineasDeDevolucion.devolucionId,
      lineaDeVentaId: lineasDeDevolucion.lineaDeVentaId,
      descripcion: lineasDeVenta.descripcion,
      destinoDeReceta: sql<DestinoDeLoHecho | null>`max(${lineasDeDevolucion.destinoDeReceta})`,
      cantidad: sql<string>`sum(${lineasDeDevolucion.cantidad})`,
      monto: sql<string>`sum(${lineasDeDevolucion.monto})`,
    })
    .from(lineasDeDevolucion)
    .innerJoin(lineasDeVenta, eq(lineasDeVenta.id, lineasDeDevolucion.lineaDeVentaId))
    .where(inArray(lineasDeDevolucion.devolucionId, ids))
    .groupBy(
      lineasDeDevolucion.devolucionId,
      lineasDeDevolucion.lineaDeVentaId,
      lineasDeVenta.descripcion,
      lineasDeVenta.orden,
    )
    .orderBy(asc(lineasDeVenta.orden));

async function lineasPorDevolucion(ids: string[]) {
  const filas = await lineasDevueltasDe(ids);
  const porDevolucion = new Map<string, DevolucionDeVentaDto['lineas']>();
  for (const { devolucionId, ...linea } of filas) {
    porDevolucion.set(devolucionId, [...(porDevolucion.get(devolucionId) ?? []), linea]);
  }
  return porDevolucion;
}

/** La fecha de emisión de cada nota, por su certificación. */
async function fechasDeLasNotas(filas: readonly FilaDeDevolucion[]) {
  const ids = filas.flatMap((fila) => (fila.certificacionId ? [fila.certificacionId] : []));
  if (ids.length === 0) return new Map<string, string>();
  const notas = await transaccionEnCurso()
    .select({ id: certificacionesFel.id, fecha: certificacionesFel.fechaDeEmision })
    .from(certificacionesFel)
    .where(inArray(certificacionesFel.id, ids));
  return new Map(notas.map((nota) => [nota.id, nota.fecha]));
}

async function conSusLineas(filas: FilaDeDevolucion[]): Promise<DevolucionDeVentaDto[]> {
  if (filas.length === 0) return [];
  const lineas = await lineasPorDevolucion(filas.map((fila) => fila.id));
  const fechas = await fechasDeLasNotas(filas);
  return filas.map((fila) =>
    comoDto(fila, {
      lineas: lineas.get(fila.id) ?? [],
      fechaDeLaNota: (fila.certificacionId && fechas.get(fila.certificacionId)) || null,
    }),
  );
}

/** Las devoluciones de ventas; la seguridad por empresa y por caja (RLS) limita las filas. */
export class RepositorioDeDevolucionesDeVentaDrizzle implements RepositorioDeDevolucionesDeVenta {
  async bloquearVenta(ventaId: string): Promise<VentaPorDevolver | null> {
    return aVenta(await consultaDeVenta(ventaId).for('update'));
  }

  async leerVenta(ventaId: string): Promise<VentaPorDevolver | null> {
    return aVenta(await consultaDeVenta(ventaId));
  }

  lineasVendidas(ventaId: string): Promise<LineaVendida[]> {
    return lineasVendidasDe(ventaId);
  }

  bajasDeLaDeuda(cargoId: string): Promise<BajasDeLaDeuda> {
    return bajasDeLaDeudaDe(cargoId);
  }

  async porClave(claveDeIdempotencia: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: devolucionesDeVenta.id, hashDelContenido: devolucionesDeVenta.hashDelContenido })
      .from(devolucionesDeVenta)
      .where(eq(devolucionesDeVenta.claveDeIdempotencia, claveDeIdempotencia));
    return fila ?? null;
  }

  async agregar(devolucion: DevolucionDeVentaNueva): Promise<void> {
    await transaccionEnCurso().insert(devolucionesDeVenta).values(devolucion);
  }

  async agregarLineas(lineas: LineaDeDevolucionNueva[]): Promise<void> {
    await transaccionEnCurso().insert(lineasDeDevolucion).values(lineas);
  }

  async agregarInsumos(insumos: InsumoDevueltoNuevo[]): Promise<void> {
    if (insumos.length) await transaccionEnCurso().insert(insumosDevueltos).values(insumos);
  }

  async vigentesDeLaVenta(ventaId: string): Promise<DevolucionVigente[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: devolucionesDeVenta.id,
        numero: devolucionesDeVenta.numero,
        anioDeNumero: devolucionesDeVenta.anioDeNumero,
        total: devolucionesDeVenta.total,
      })
      .from(devolucionesDeVenta)
      .where(and(eq(devolucionesDeVenta.ventaId, ventaId), eq(devolucionesDeVenta.estado, 'vigente')))
      .orderBy(asc(devolucionesDeVenta.anioDeNumero), asc(devolucionesDeVenta.numero));
    return filas.map(({ total, ...fila }) => ({ ...fila, totalCentavos: aCentavos(total) }));
  }

  async buscar(id: string): Promise<DevolucionDeVentaDto | null> {
    const filas = await transaccionEnCurso().select().from(devolucionesDeVenta).where(eq(devolucionesDeVenta.id, id));
    return (await conSusLineas(filas))[0] ?? null;
  }

  async deLaVenta(ventaId: string): Promise<DevolucionDeVentaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(devolucionesDeVenta)
      .where(eq(devolucionesDeVenta.ventaId, ventaId))
      .orderBy(asc(devolucionesDeVenta.anioDeNumero), asc(devolucionesDeVenta.numero));
    return conSusLineas(filas);
  }
}
