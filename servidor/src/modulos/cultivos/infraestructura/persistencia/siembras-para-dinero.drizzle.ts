import { and, asc, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SiembraConDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { renglonesDePresupuesto } from './presupuesto.tablas.js';

export const veTodasLasLocalidades = (conAlcanceTotal: readonly string[] | undefined): boolean =>
  conAlcanceTotal?.includes(ALCANCE_DE_LOCALIDADES.recurso) ?? false;

async function sumasPorCiclo(ids: string[]) {
  const bd = transaccionEnCurso();
  const gastado = await bd
    .select({ cicloId: costosDelCiclo.cicloId, total: sql<string>`sum(${costosDelCiclo.monto})` })
    .from(costosDelCiclo)
    .where(and(inArray(costosDelCiclo.cicloId, ids), inArray(costosDelCiclo.origen, [...ORIGENES_DE_CARGO])))
    .groupBy(costosDelCiclo.cicloId);
  const previsto = await bd
    .select({
      cicloId: renglonesDePresupuesto.cicloId,
      mes: renglonesDePresupuesto.mes,
      total: sql<string>`sum(${renglonesDePresupuesto.monto})`,
    })
    .from(renglonesDePresupuesto)
    .where(inArray(renglonesDePresupuesto.cicloId, ids))
    .groupBy(renglonesDePresupuesto.cicloId, renglonesDePresupuesto.mes)
    .orderBy(asc(renglonesDePresupuesto.mes));
  return { gastado: new Map(gastado.map((f) => [f.cicloId, aCentavos(f.total)])), previsto };
}

/** Las siembras planificadas o en curso que se ven (RLS por localidad), con su presupuesto por mes de uso. */
export async function siembrasConDinero(desdeElMes: string): Promise<SiembraConDinero[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(ciclos)
    .where(inArray(ciclos.estado, ['planificado', 'en_curso']))
    .orderBy(asc(ciclos.codigo));
  if (filas.length === 0) return [];
  const { gastado, previsto } = await sumasPorCiclo(filas.map(({ id }) => id));
  return filas.map((ciclo) => {
    const suyos = previsto.filter(({ cicloId }) => cicloId === ciclo.id);
    return {
      nombre: ciclo.nombre,
      presupuestadoCentavos: suyos.length === 0 ? null : suyos.reduce((total, f) => total + aCentavos(f.total), 0),
      gastadoCentavos: gastado.get(ciclo.id) ?? 0,
      porMes: suyos
        .filter(({ mes }) => mes >= desdeElMes)
        .map(({ mes, total }) => ({ mes, centavos: aCentavos(total) })),
      fechaDeCosecha: ciclo.fechaDeCosechaEsperada,
      cantidadEsperada: ciclo.produccionEsperada,
    };
  });
}
