import { and, asc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { OrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { LineaDeRecepcionDto, PorRecibirDto, RecepcionDto } from '../../aplicacion/dto/recepcion.dto.js';
import type { ConsultasDeRecepciones } from '../../aplicacion/puertos/recepciones.js';
import { loPorRecibir } from './por-recibir.consulta.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { lineasDeRecepciones, recepciones } from './recepciones.tablas.js';
import { versionesDeOrdenes } from './versiones.tablas.js';

/** La anotó quien creó, corrigió o envió la orden. */
const mismaPersona = sql<boolean>`(${recepciones.creadoPor} = ${ordenes.creadoPor} or exists (
  select 1 from ${versionesDeOrdenes} where ${versionesDeOrdenes.ordenId} = ${recepciones.ordenId}
    and ${versionesDeOrdenes.creadoPor} = ${recepciones.creadoPor}))`;

const cabeceras = (condicion: SQL) =>
  transaccionEnCurso()
    .select({ recepcion: recepciones, mismaPersona })
    .from(recepciones)
    .innerJoin(ordenes, eq(ordenes.id, recepciones.ordenId))
    .where(condicion)
    .orderBy(asc(recepciones.fecha), asc(recepciones.creadoEn), asc(recepciones.id));

async function lineasDe(recepcionIds: string[]): Promise<Map<string, LineaDeRecepcionDto[]>> {
  const filas = await transaccionEnCurso()
    .select({ linea: lineasDeRecepciones, pedida: lineasDeOrdenes.descripcion, unidadNombre: unidades.nombre })
    .from(lineasDeRecepciones)
    .innerJoin(lineasDeOrdenes, eq(lineasDeOrdenes.id, lineasDeRecepciones.lineaDeOrdenId))
    .leftJoin(unidades, eq(unidades.id, lineasDeOrdenes.unidadId))
    .where(inArray(lineasDeRecepciones.recepcionId, recepcionIds))
    .orderBy(asc(lineasDeOrdenes.numero));
  const porRecibo = new Map<string, LineaDeRecepcionDto[]>();
  for (const { linea, pedida, unidadNombre } of filas) {
    const { recepcionId, lineaDeOrdenId, cantidad, cantidadRechazada } = linea;
    const dto = { lineaDeOrdenId, descripcion: pedida, unidadNombre, cantidad, cantidadRechazada };
    porRecibo.set(recepcionId, [...(porRecibo.get(recepcionId) ?? []), dto]);
  }
  return porRecibo;
}

type Cabecera = Awaited<ReturnType<typeof cabeceras>>[number];

const dtoDe = ({ recepcion, mismaPersona: igual }: Cabecera, lineas: LineaDeRecepcionDto[]): RecepcionDto => ({
  id: recepcion.id,
  ordenId: recepcion.ordenId,
  fecha: recepcion.fecha,
  estado: recepcion.estado,
  recibio: recepcion.recibio,
  numeroDeVale: recepcion.numeroDeVale,
  observaciones: recepcion.observaciones,
  registradaEn: recepcion.creadoEn.toISOString(),
  mismaPersona: igual,
  documentoDeInventarioId: recepcion.documentoDeInventarioId,
  motivoDeAnulacion: recepcion.motivoDeAnulacion,
  lineas,
});

async function leer(condicion: SQL): Promise<RecepcionDto[]> {
  const filas = await cabeceras(condicion);
  if (filas.length === 0) return [];
  const lineas = await lineasDe(filas.map(({ recepcion }) => recepcion.id));
  return filas.map((fila) => dtoDe(fila, lineas.get(fila.recepcion.id) ?? []));
}

export class ConsultasDeRecepcionesDrizzle implements ConsultasDeRecepciones {
  async obtener(id: string): Promise<RecepcionDto | null> {
    return (await leer(and(eq(recepciones.id, id))!))[0] ?? null;
  }

  deLaOrden(ordenId: string): Promise<RecepcionDto[]> {
    return leer(eq(recepciones.ordenId, ordenId));
  }

  paraRecibir(orden: OrdenDto): Promise<PorRecibirDto> {
    return loPorRecibir(orden);
  }
}
