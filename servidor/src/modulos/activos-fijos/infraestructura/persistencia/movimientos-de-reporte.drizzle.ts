import { and, between, eq, isNull, notExists, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  MovimientoDeActivo,
  PeriodoDeMovimientos,
  TipoDeMovimiento,
} from '../../aplicacion/puertos/consultas-de-reportes.js';
import { fechaEnTexto } from '../../dominio/fecha-en-texto.js';
import { activos } from './activos.tablas.js';
import { bajas } from './bajas.tablas.js';
import { costos } from './costos.tablas.js';
import { divisiones } from './divisiones.tablas.js';
import { excesoDeLaMejora } from './excesos-contables.js';
import { mejoras } from './mejoras.tablas.js';
import { nombresDeUbicaciones } from './nombres-de-ubicaciones.js';
import { tramos } from './tramos.tablas.js';
import { traslados } from './traslados.tablas.js';
import { UbicacionesEnEmpresas } from './ubicaciones-en-empresas.drizzle.js';

type Fechas = PeriodoDeMovimientos;

/**
 * La fecha con que se informa: lo anterior al inicio que no es un saldo inicial (una compra, AF-3d) cuenta desde el
 * inicio. Sin fecha de inicio, `greatest` la ignora y queda la suya.
 */
const desdeElInicio = (fecha: AnyColumn, esSaldoInicial: SQL, inicio: string | null): SQL<string> =>
  sql<string>`(case when ${esSaldoInicial} then ${fecha} else greatest(${fecha}, ${inicio}::date) end)::text`;

const conLaFactura = (detalle: string, real: string, informada: string): string =>
  real === informada ? detalle : `${detalle} (factura del ${fechaEnTexto(real)}, anterior al inicio de la empresa)`;

const sinCifras = {
  montoCentavos: null,
  costoFiscalCentavos: null,
  precioCentavos: null,
  resultadoContableCentavos: null,
  resultadoFiscalCentavos: null,
} as const;

const delActivo = { codigo: activos.codigo, descripcion: activos.descripcion };
const centavosONulo = (monto: string | null): number | null => (monto === null ? null : aCentavos(monto));

/** Un activo nacido de una división copia la fecha de adquisición del origen: no es un alta del período. */
const nacidoDeUnaDivision = () =>
  transaccionEnCurso()
    .select({ uno: sql`1` })
    .from(divisiones)
    .where(and(eq(divisiones.activoNuevoId, activos.id), eq(divisiones.estado, 'vigente')));

async function altas({ desde, hasta, fechaDeInicio }: Fechas): Promise<MovimientoDeActivo[]> {
  const fecha = desdeElInicio(activos.fechaDeAdquisicion, sql`${activos.origen} = 'saldo_inicial'`, fechaDeInicio);
  const filas = await transaccionEnCurso()
    .select({ activoId: activos.id, fecha, real: activos.fechaDeAdquisicion, ...delActivo })
    .from(activos)
    .where(and(sql`${fecha} between ${desde} and ${hasta}`, notExists(nacidoDeUnaDivision())));
  return filas.map(({ real, ...fila }) => ({
    ...{ ...sinCifras, ...fila, tipo: 'alta' as const },
    detalle: conLaFactura('Alta del activo', real, fila.fecha),
  }));
}

async function costosDelPeriodo({ desde, hasta, fechaDeInicio }: Fechas): Promise<MovimientoDeActivo[]> {
  const fecha = desdeElInicio(costos.fecha, sql`${costos.origen} = 'saldo_inicial'`, fechaDeInicio);
  const columnas = { activoId: costos.activoId, fecha, real: costos.fecha, monto: costos.monto };
  const filas = await transaccionEnCurso()
    .select({ ...columnas, clase: costos.claseDeCosto, ...delActivo })
    .from(costos)
    .innerJoin(activos, eq(activos.id, costos.activoId))
    .where(and(eq(costos.estado, 'vigente'), isNull(costos.mejoraId), sql`${fecha} between ${desde} and ${hasta}`));
  return filas.map(({ monto, clase, real, ...fila }) => ({
    ...{ ...sinCifras, ...fila, tipo: 'costo' as const },
    detalle: conLaFactura(`Costo: ${clase.replaceAll('_', ' ')}`, real, fila.fecha),
    montoCentavos: aCentavos(monto),
  }));
}

const conElExceso = (detalle: string, exceso: number): string =>
  exceso > 0 ? `${detalle} (exceso sobre el valor en libros: Q ${deCentavos(exceso)})` : detalle;

async function mejorasDelPeriodo({ desde, hasta }: Fechas): Promise<MovimientoDeActivo[]> {
  const total = sql<string>`(select coalesce(sum(${costos.monto}), 0)::text from ${costos}
    where ${costos.mejoraId} = ${mejoras.id} and ${costos.estado} = 'vigente')`;
  const filas = await transaccionEnCurso()
    .select({
      activoId: mejoras.activoId,
      fecha: mejoras.fecha,
      detalle: mejoras.descripcion,
      monto: total,
      exceso: excesoDeLaMejora(),
      ...delActivo,
    })
    .from(mejoras)
    .innerJoin(activos, eq(activos.id, mejoras.activoId))
    .where(and(eq(mejoras.estado, 'vigente'), between(mejoras.fecha, desde, hasta)));
  return filas.map(({ monto, exceso, ...fila }) => ({
    ...{ ...sinCifras, ...fila, tipo: 'mejora' as const },
    detalle: conElExceso(fila.detalle, aCentavos(exceso)),
    montoCentavos: aCentavos(monto),
  }));
}

async function cambiosDeMatricula({ desde, hasta }: Fechas): Promise<MovimientoDeActivo[]> {
  const filas = await transaccionEnCurso()
    .select({ activoId: tramos.activoId, fecha: tramos.desdePeriodo, ...delActivo })
    .from(tramos)
    .innerJoin(activos, eq(activos.id, tramos.activoId))
    .where(
      and(
        eq(tramos.vigente, true),
        eq(tramos.libro, 'fiscal'),
        eq(tramos.causa, 'cambio_de_matricula'),
        between(tramos.desdePeriodo, desde, hasta),
      ),
    );
  return filas.map((fila) => ({ ...sinCifras, ...fila, tipo: 'cambio_de_matricula', detalle: 'Cambio de matrícula' }));
}

async function trasladosDelPeriodo({ desde, hasta }: Fechas): Promise<MovimientoDeActivo[]> {
  const filas = await transaccionEnCurso()
    .select({ traslado: traslados, ...delActivo })
    .from(traslados)
    .innerJoin(activos, eq(activos.id, traslados.activoId))
    .where(and(eq(traslados.estado, 'vigente'), eq(traslados.esAlta, false), between(traslados.fecha, desde, hasta)));
  const nombres = await nombresDeUbicaciones(
    new UbicacionesEnEmpresas(),
    filas.map((fila) => fila.traslado),
  );
  return filas.map(({ traslado, ...fila }) => {
    const destino = traslado.aBodega ? 'Bodega de activos' : nombres.localidad(traslado.localidadId);
    const quien = traslado.responsable ? ` (${traslado.responsable})` : '';
    return {
      ...{ ...sinCifras, ...fila, activoId: traslado.activoId, fecha: traslado.fecha, tipo: 'traslado' as const },
      detalle: `Traslado a ${destino ?? 'sin localidad'}${quien}`,
    };
  });
}

async function bajasDelPeriodo({ desde, hasta }: Fechas): Promise<MovimientoDeActivo[]> {
  const filas = await transaccionEnCurso()
    .select({ baja: bajas, ...delActivo })
    .from(bajas)
    .innerJoin(activos, eq(activos.id, bajas.activoId))
    .where(and(eq(bajas.estado, 'vigente'), between(bajas.fecha, desde, hasta)));
  return filas.map(({ baja, ...fila }) => ({
    ...{ ...fila, activoId: baja.activoId, fecha: baja.fecha, detalle: baja.descripcion },
    ...{ tipo: baja.causa === 'venta' ? ('venta' as const) : ('baja' as const), montoCentavos: aCentavos(baja.costo) },
    ...{ costoFiscalCentavos: aCentavos(baja.costoFiscal), precioCentavos: centavosONulo(baja.precio) },
    ...{ resultadoContableCentavos: centavosONulo(baja.resultadoContable) },
    resultadoFiscalCentavos: centavosONulo(baja.resultadoFiscal),
  }));
}

const BUSCADORES: Record<TipoDeMovimiento, (fechas: Fechas) => Promise<MovimientoDeActivo[]>> = {
  alta: altas,
  costo: costosDelPeriodo,
  mejora: mejorasDelPeriodo,
  cambio_de_matricula: cambiosDeMatricula,
  traslado: trasladosDelPeriodo,
  baja: async (fechas) => (await bajasDelPeriodo(fechas)).filter((movimiento) => movimiento.tipo === 'baja'),
  venta: async (fechas) => (await bajasDelPeriodo(fechas)).filter((movimiento) => movimiento.tipo === 'venta'),
};

/** Lo que les pasó a los activos entre dos fechas (A1): altas, costos, mejoras, matrículas, traslados, bajas y ventas. */
export async function movimientosParaReporte(fechas: Fechas, tipo?: TipoDeMovimiento): Promise<MovimientoDeActivo[]> {
  const tipos = tipo ? [tipo] : (Object.keys(BUSCADORES) as TipoDeMovimiento[]);
  const encontrados: MovimientoDeActivo[] = [];
  for (const clave of tipos) encontrados.push(...(await BUSCADORES[clave](fechas)));
  return encontrados.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.codigo.localeCompare(b.codigo));
}
