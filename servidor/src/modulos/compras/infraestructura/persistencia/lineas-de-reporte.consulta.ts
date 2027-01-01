import { and, asc, desc, eq, gte, inArray, lte, min, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { FiltroDeLineas, LineasLeidas } from '../../aplicacion/puertos/reportes.js';
import { deDiezmilesimas } from '../../dominio/cantidades.js';
import { efectoDeLasNotas, SIN_FACTURAR } from '../../dominio/cotejo.js';
import { entraABodega } from '../../dominio/recepcion.js';
import type { LineaDeReporte } from '../../dominio/reportes/linea-de-reporte.js';
import { numeroDeOrden } from '../../dominio/texto-de-la-orden.js';
import { lineaConRecibido } from './avance.js';
import { facturadoPorLinea } from './facturado.consulta.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { recibidoPorLinea } from './recibido.consulta.js';
import { lineasDeRecepciones, recepciones } from './recepciones.tablas.js';

/** Cuántas órdenes, las más nuevas, entran en un reporte. */
export const ORDENES_POR_REPORTE = 1000;

function filtrosDe({ conCerradas, desde, hasta }: FiltroDeLineas): SQL {
  const filtros = [inArray(ordenes.estado, conCerradas ? ['vigente', 'cerrada'] : ['vigente'])];
  if (desde) filtros.push(gte(ordenes.fecha, desde));
  if (hasta) filtros.push(lte(ordenes.fecha, hasta));
  return and(...filtros)!;
}

const cabeceras = (filtro: FiltroDeLineas) =>
  transaccionEnCurso()
    .select({ orden: ordenes, proveedor: terceros.nombreMostrar })
    .from(ordenes)
    .innerJoin(proveedores, eq(proveedores.id, ordenes.proveedorId))
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .where(filtrosDe(filtro))
    .orderBy(desc(ordenes.fecha), desc(ordenes.numero), ordenes.id)
    .limit(ORDENES_POR_REPORTE + 1);

type Cabecera = Awaited<ReturnType<typeof cabeceras>>[number];

const lineasDe = (ordenIds: string[]) =>
  transaccionEnCurso()
    .select({ linea: lineasDeOrdenes, unidadNombre: unidades.nombre })
    .from(lineasDeOrdenes)
    .leftJoin(unidades, eq(unidades.id, lineasDeOrdenes.unidadId))
    .where(inArray(lineasDeOrdenes.ordenId, ordenIds))
    .orderBy(asc(lineasDeOrdenes.numero));

async function primeraRecepcion(ordenIds: string[]): Promise<Map<string, string>> {
  const filas = await transaccionEnCurso()
    .select({ lineaId: lineasDeRecepciones.lineaDeOrdenId, fecha: min(recepciones.fecha) })
    .from(lineasDeRecepciones)
    .innerJoin(recepciones, eq(recepciones.id, lineasDeRecepciones.recepcionId))
    .where(and(inArray(recepciones.ordenId, ordenIds), eq(recepciones.estado, 'vigente')))
    .groupBy(lineasDeRecepciones.lineaDeOrdenId);
  return new Map(filas.map((f) => [f.lineaId, f.fecha!]));
}

async function avanceDeLas(ordenIds: string[]) {
  return {
    recibido: await recibidoPorLinea(ordenIds),
    facturado: await facturadoPorLinea(ordenIds),
    desde: await primeraRecepcion(ordenIds),
  };
}

type Avance = Awaited<ReturnType<typeof avanceDeLas>>;
type Leida = Awaited<ReturnType<typeof lineasDe>>[number];

function lineaDe({ linea, unidadNombre }: Leida, { orden, proveedor }: Cabecera, avance: Avance): LineaDeReporte {
  const recibido = avance.recibido.get(linea.id) ?? 0n;
  const facturado = avance.facturado.get(linea.id) ?? SIN_FACTURAR;
  const dto = lineaConRecibido({ linea, unidadNombre }, recibido, facturado);
  const recibidaNeta = deDiezmilesimas(efectoDeLasNotas(recibido, facturado).recibida);
  const { fecha, fechaEsperada, moneda } = orden;
  const { descripcion, articuloId, unidadId, recibida, facturada, pendiente } = dto;
  return {
    ...{ orden: numeroDeOrden(orden), proveedor, fecha, fechaEsperada, moneda, descripcion, articuloId, unidadId },
    ...{
      unidad: unidadNombre,
      entraABodega: entraABodega(dto),
      pedida: dto.cantidad,
      recibida,
      recibidaNeta,
      facturada,
      pendiente,
    },
    total: dto.precioUnitario === null ? null : dto.total,
    recibidaDesde: avance.desde.get(linea.id) ?? null,
  };
}

/** Las líneas de las órdenes que quien pregunta alcanza a ver, la más nueva primero. */
export async function lineasDeReporte(filtro: FiltroDeLineas): Promise<LineasLeidas> {
  const todas = await cabeceras(filtro);
  const leidas = todas.slice(0, ORDENES_POR_REPORTE);
  const recortado = todas.length > leidas.length;
  if (leidas.length === 0) return { lineas: [], recortado };
  const ids = leidas.map(({ orden }) => orden.id);
  const filas = await lineasDe(ids);
  const avance = await avanceDeLas(ids);
  const lineas = leidas.flatMap((cabecera) =>
    filas.filter((f) => f.linea.ordenId === cabecera.orden.id).map((f) => lineaDe(f, cabecera, avance)),
  );
  return { lineas, recortado };
}
