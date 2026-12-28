import { and, gt, isNull, lte, or, sql, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import {
  cierreDe,
  type LectorDeRelacionesDePrestacion,
  type RelacionDePrestacion,
} from '../../aplicacion/prestacion-anual/puertos.js';
import { derivadosDe, fuentesDeLasRelaciones, type FilaDeRelacion } from './fuentes-de-las-relaciones.drizzle.js';
import {
  LectorDeRelacionesPorLiquidarDrizzle,
  relacionPorLiquidar,
} from './lector-de-relaciones-por-liquidar.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Fuentes = Awaited<ReturnType<typeof fuentesDeLasRelaciones>>;
type Fila = { relacion: FilaDeRelacion; trabajador: typeof trabajadores.$inferSelect };

/** Las relaciones que siguen después del cierre: quien termina ese día o antes recibe lo suyo en el finiquito. */
const vigentesAlCierre = (cierre: string) =>
  transaccionEnCurso()
    .select({ relacion: relacionesLaborales, trabajador: trabajadores })
    .from(relacionesLaborales)
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .where(
      and(
        lte(relacionesLaborales.fechaDeInicio, cierre),
        or(isNull(relacionesLaborales.fechaDeFin), gt(relacionesLaborales.fechaDeFin, cierre)),
      ),
    )
    .orderBy(relacionesLaborales.fechaDeInicio, relacionesLaborales.id);

/** La relación con su condición del cierre, si esa condición es del grupo de la planilla. */
function relacionDelGrupo(
  { relacion, trabajador }: Fila,
  datos: { fuentes: Fuentes; grupoDePagoId: string; cierre: string },
): RelacionDePrestacion[] {
  const { fuentes, cierre } = datos;
  const lista = (fuentes.condiciones.get(relacion.id) ?? []).filter(({ vigenteDesde }) => vigenteDesde <= cierre);
  const condicion = lista[lista.length - 1];
  if (condicion?.grupoDePagoId !== datos.grupoDePagoId) return [];
  const derivados = derivadosDe(relacion, {
    ...fuentes,
    conIsr: fuentes.conIsr.has(condicion.id),
    conPrestacionFija: lista.some(({ id }) => fuentes.conPrestacionFija.has(id)),
  });
  const base = relacionPorLiquidar({ relacion, condiciones: lista, derivados }, trabajador);
  return [{ ...base, fechaDeFin: cierre, fechaDeFinReal: relacion.fechaDeFin }];
}

/**
 * Las personas de la planilla de una prestación anual: su relación sigue al cierre del período y su condición de ese día
 * es del grupo. Lo que se lee aquí está bajo la seguridad por empresa, localidad y grupo (RLS).
 */
export class LectorDeRelacionesDePrestacionDrizzle
  extends LectorDeRelacionesPorLiquidarDrizzle
  implements LectorDeRelacionesDePrestacion
{
  override async leer(planilla: PlanillaParaLeer): Promise<RelacionDePrestacion[]> {
    const cierre = cierreDe(planilla);
    const filas = await vigentesAlCierre(cierre);
    const fuentes = await fuentesDeLasRelaciones(
      planilla,
      filas.map(({ relacion }) => relacion),
    );
    const datos = { fuentes, grupoDePagoId: planilla.grupoDePagoId, cierre };
    return filas.flatMap((fila) => relacionDelGrupo(fila, datos));
  }

  override async contarTodas(planilla: PlanillaParaLeer): Promise<number> {
    const cierre = cierreDe(planilla);
    const { rows } = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.relaciones_de_prestacion(${planilla.grupoDePagoId}::uuid, ${cierre}::date) as total`,
    );
    return Number(rows[0]?.total ?? 0);
  }
}
