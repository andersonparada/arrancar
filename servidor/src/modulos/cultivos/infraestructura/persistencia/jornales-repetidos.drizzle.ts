import { and, asc, eq, gt, sql, type SQL } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { JornalesRepetidos, LaborRepetidaEnLaBolsa } from '../../aplicacion/puertos/repartos.js';
import { numeroDeLabor } from '../../dominio/labor-del-dia.js';
import { costosDePlanilla } from './costos-de-planilla.tablas.js';
import { labores } from './labores.tablas.js';
import { repartos } from './repartos.tablas.js';

/** Las vigentes que llevan jornales propios de Cultivos: las de «El día de la cuadrilla» no guardan costo. */
export const laborConJornalesDeCultivos = (l: typeof labores): SQL =>
  and(eq(l.estado, 'vigente'), eq(l.origenDeJornales, 'cultivos'), gt(l.jornales, '0'))!;

/**
 * El trabajo común de esa labor que la planilla cargó, sigue sin anular y ningún reparto de su mes o posterior llevó. Un
 * reparto solo llevó lo que ya estaba en la bolsa cuando se hizo: el cargo de una planilla aprobada después sigue pendiente.
 */
function pagadoYPorRepartir(hasta: string): SQL {
  const c = costosDePlanilla;
  return sql`exists (select 1 from ${c}
    where ${c.localidadId} = ${labores.localidadId} and ${c.fechaDelHecho} = ${labores.fecha}
      and ${c.cicloId} is null and ${c.tipo} = 'cargo' and ${c.fecha} <= ${hasta}
      and not exists (select 1 from cultivos.costos_de_planilla r
            where r.tipo = 'reversa' and r.planilla_id = ${c.planillaId} and r.labor_del_dia_id = ${c.laborDelDiaId}
              and r.labor_id is null)
      and not exists (select 1 from ${repartos}
            where ${repartos.localidadId} = ${c.localidadId} and ${repartos.estado} = 'vigente'
              and ${repartos.mes} >= date_trunc('month', ${c.fecha})
              and ${repartos.creadoEn} > ${c.creadoEn}))`;
}

export class JornalesRepetidosDrizzle implements JornalesRepetidos {
  private readonly modulos = new ModulosActivosDeLaCuentaEnRegistro();

  async porRepartir(
    { cuentaId }: Operador,
    { localidadId, hasta }: { localidadId: string; hasta: string },
  ): Promise<LaborRepetidaEnLaBolsa[]> {
    if (!(await this.modulos.activosPara(cuentaId)).has('planilla')) return [];
    const l = labores;
    const filas = await transaccionEnCurso()
      .select({ anio: l.anio, numero: l.numero, fecha: l.fecha })
      .from(l)
      .where(and(eq(l.localidadId, localidadId), laborConJornalesDeCultivos(l), pagadoYPorRepartir(hasta)))
      .orderBy(asc(l.fecha), asc(l.anio), asc(l.numero));
    return filas.map(({ anio, numero, fecha }) => ({ numero: numeroDeLabor(anio, numero), fecha }));
  }
}
