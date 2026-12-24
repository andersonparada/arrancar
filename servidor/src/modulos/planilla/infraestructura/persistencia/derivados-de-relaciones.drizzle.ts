import { unoPorUno } from '../../../core/compartido/aplicacion/concurrencia.js';
import { and, desc, eq, gt, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NaturalezaDeLaLabor } from '../../dominio/datos-de-puesto.js';
import { condiciones } from './condiciones.tablas.js';
import { novedades } from './novedades.tablas.js';
import { planillas } from './planillas.tablas.js';
import { puestos } from './puestos.tablas.js';
import { recibos } from './recibos.tablas.js';
import type { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** Lo que de una relación sale de otras tablas y alimenta los avisos del contrato (`docs/modulos/diseno-planilla.md` §23.3). */
export interface DerivadosDeRelacion {
  naturalezaDelPuesto: NaturalezaDeLaLabor | null;
  conNovedadesTrasElPlazo: boolean;
  /** Tiene un finiquito vigente ya pagado. */
  conFiniquito: boolean;
}

type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;

/** La naturaleza del puesto de la última condición de cada relación. */
async function naturalezaPorRelacion(relacionIds: string[]): Promise<Map<string, NaturalezaDeLaLabor>> {
  const filas = await transaccionEnCurso()
    .select({ relacionId: condiciones.relacionId, naturaleza: puestos.naturalezaDeLaLabor })
    .from(condiciones)
    .innerJoin(puestos, eq(puestos.id, condiciones.puestoId))
    .where(inArray(condiciones.relacionId, relacionIds))
    .orderBy(desc(condiciones.vigenteDesde));
  const porRelacion = new Map<string, NaturalezaDeLaLabor>();
  for (const { relacionId, naturaleza } of filas) {
    if (!porRelacion.has(relacionId)) porRelacion.set(relacionId, naturaleza);
  }
  return porRelacion;
}

/** ¿Tiene la persona novedades vigentes después de la fecha de fin estimada de esta relación a plazo? */
async function conNovedadesTrasElPlazo(relacion: FilaDeRelacion): Promise<boolean> {
  if (relacion.tipoDeContrato === 'indefinido' || relacion.fechaDeFinEstimada === null) return false;
  const filas = await transaccionEnCurso()
    .select({ id: novedades.id })
    .from(novedades)
    .where(
      and(
        eq(novedades.trabajadorId, relacion.trabajadorId),
        eq(novedades.estado, 'vigente'),
        gt(novedades.fecha, relacion.fechaDeFinEstimada),
      ),
    )
    .limit(1);
  return filas.length > 0;
}

/** Las relaciones con un finiquito vigente, aprobado y ya pagado (o sin pago que hacer). */
async function relacionesConFiniquito(relacionIds: string[]): Promise<Set<string>> {
  const filas = await transaccionEnCurso()
    .select({ relacionId: recibos.relacionId })
    .from(recibos)
    .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
    .where(
      and(
        inArray(recibos.relacionId, relacionIds),
        eq(recibos.tipoDePlanilla, 'finiquito'),
        eq(recibos.vigente, true),
        inArray(planillas.estado, ['aprobada', 'pagada']),
        inArray(recibos.estadoDePago, ['pagado', 'sin_pago']),
      ),
    );
  return new Set(filas.map(({ relacionId }) => relacionId));
}

/** Por cada relación (en el mismo orden), lo que sale de su puesto y de sus novedades. */
export async function derivadosDeRelaciones(filas: FilaDeRelacion[]): Promise<DerivadosDeRelacion[]> {
  if (filas.length === 0) return [];
  const ids = filas.map(({ id }) => id);
  const naturalezas = await naturalezaPorRelacion(ids);
  const conFiniquito = await relacionesConFiniquito(ids);
  return unoPorUno(filas, async (fila) => ({
    naturalezaDelPuesto: naturalezas.get(fila.id) ?? null,
    conNovedadesTrasElPlazo: await conNovedadesTrasElPlazo(fila),
    conFiniquito: conFiniquito.has(fila.id),
  }));
}
