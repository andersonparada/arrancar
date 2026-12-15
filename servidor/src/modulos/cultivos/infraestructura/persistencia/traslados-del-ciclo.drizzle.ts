import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TrasladoDelCicloDto } from '../../aplicacion/dto/labor.dto.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ajustesDeDivision, renglonesDeAjusteDeDivision } from './ajustes-de-division.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';
import { divisionesDeCiclo, renglonesDeDivision } from './divisiones-de-ciclo.tablas.js';
import { recalculosDeInsumos } from './recalculos-de-insumos.tablas.js';

const otros = alias(ciclos, 'otros');

/** El otro ciclo de la división visto desde `cicloId`: el nuevo si es el origen, el origen si es el nuevo. */
const elOtro = (cicloId: string) =>
  or(
    and(eq(divisionesDeCiclo.cicloDeOrigenId, cicloId), eq(divisionesDeCiclo.cicloNuevoId, otros.id)),
    and(eq(divisionesDeCiclo.cicloNuevoId, cicloId), eq(divisionesDeCiclo.cicloDeOrigenId, otros.id)),
  );

type Traslados = Map<string, TrasladoDelCicloDto>;

async function deDivisiones(cicloId: string, renglonIds: string[], traslados: Traslados): Promise<void> {
  const filas = await transaccionEnCurso()
    .select({
      renglonId: renglonesDeDivision.id,
      divisionId: divisionesDeCiclo.id,
      otroCicloId: otros.id,
      otroCicloNombre: otros.nombre,
    })
    .from(renglonesDeDivision)
    .innerJoin(divisionesDeCiclo, eq(renglonesDeDivision.divisionId, divisionesDeCiclo.id))
    .innerJoin(otros, elOtro(cicloId))
    .where(inArray(renglonesDeDivision.id, renglonIds));
  for (const { renglonId, ...fila } of filas)
    traslados.set(renglonId, { ...fila, tipo: 'division', esDeRedondeo: false, causa: null });
}

interface FilaDeAjuste {
  divisionId: string;
  otroCicloId: string;
  otroCicloNombre: string;
  origen: string | null;
  fechaDelHecho: string;
  rubroDelRenglon: string;
  rubroDelHecho: string | null;
}

/** Un renglón es «de redondeo» cuando mueve un centavo en un rubro que el hecho no tocó (CU-6e-P5). */
function delAjuste(fila: FilaDeAjuste): TrasladoDelCicloDto {
  const { origen, fechaDelHecho, rubroDelRenglon, rubroDelHecho, ...datos } = fila;
  const esDeRedondeo = rubroDelHecho !== null && rubroDelRenglon !== rubroDelHecho;
  return { ...datos, tipo: 'ajuste', esDeRedondeo, causa: { origen: origen ?? 'recalculo_de_insumos', fechaDelHecho } };
}

async function deAjustes(cicloId: string, renglonIds: string[], traslados: Traslados): Promise<void> {
  const filas = await transaccionEnCurso()
    .select({
      renglonId: renglonesDeAjusteDeDivision.id,
      divisionId: divisionesDeCiclo.id,
      otroCicloId: otros.id,
      otroCicloNombre: otros.nombre,
      origen: costosDelCiclo.origen,
      fechaDelHecho: ajustesDeDivision.fechaDelHecho,
      rubroDelRenglon: renglonesDeAjusteDeDivision.rubroId,
      rubroDelHecho: sql<string | null>`coalesce(${costosDelCiclo.rubroId}, ${aplicaciones.rubroId})`,
    })
    .from(renglonesDeAjusteDeDivision)
    .innerJoin(ajustesDeDivision, eq(renglonesDeAjusteDeDivision.ajusteId, ajustesDeDivision.id))
    .innerJoin(divisionesDeCiclo, eq(ajustesDeDivision.divisionId, divisionesDeCiclo.id))
    .innerJoin(otros, elOtro(cicloId))
    .leftJoin(costosDelCiclo, eq(ajustesDeDivision.filaCausanteId, costosDelCiclo.id))
    .leftJoin(recalculosDeInsumos, eq(ajustesDeDivision.recalculoId, recalculosDeInsumos.id))
    .leftJoin(aplicaciones, eq(recalculosDeInsumos.aplicacionId, aplicaciones.id))
    .where(inArray(renglonesDeAjusteDeDivision.id, renglonIds));
  for (const { renglonId, ...fila } of filas) traslados.set(renglonId, delAjuste(fila));
}

/**
 * De dónde viene cada fila de traslado de un ciclo (por el id del renglón que es su `origen_id`): la división o el ajuste,
 * el otro ciclo y el hecho que causó el ajuste. Se lee con la RLS del operador: el otro ciclo es de la misma localidad.
 */
export async function trasladosDelCiclo(cicloId: string, renglonIds: string[]): Promise<Traslados> {
  const traslados: Traslados = new Map();
  if (renglonIds.length === 0) return traslados;
  await deDivisiones(cicloId, renglonIds, traslados);
  await deAjustes(cicloId, renglonIds, traslados);
  return traslados;
}
