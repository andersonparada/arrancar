import { asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjusteDeDivisionDto, RenglonDeDivisionDto } from '../../aplicacion/dto/division.dto.js';
import { ajustesDeDivision, renglonesDeAjusteDeDivision } from './ajustes-de-division.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';
import { rubros } from './rubros.tablas.js';

/** Los ajustes de cada división, con el hecho que los causó (sin fila de causa es un recálculo con el origen cerrado) y sus renglones por rubro; la RLS limita empresa y localidad. */
export async function ajustesDeLasDivisiones(divisionIds: string[]): Promise<Map<string, AjusteDeDivisionDto[]>> {
  const porDivision = new Map<string, AjusteDeDivisionDto[]>();
  if (divisionIds.length === 0) return porDivision;
  const bd = transaccionEnCurso();
  const ajustes = await bd
    .select({ ajuste: ajustesDeDivision, causa: costosDelCiclo.origen })
    .from(ajustesDeDivision)
    .leftJoin(costosDelCiclo, eq(ajustesDeDivision.filaCausanteId, costosDelCiclo.id))
    .where(inArray(ajustesDeDivision.divisionId, divisionIds))
    .orderBy(asc(ajustesDeDivision.fecha), asc(ajustesDeDivision.creadoEn));
  const renglones = await renglonesDe(ajustes.map(({ ajuste }) => ajuste.id));
  for (const { ajuste, causa } of ajustes) {
    const { id, fecha, fechaDelHecho, tratamiento, monto } = ajuste;
    const delAjuste = { id, fecha, fechaDelHecho, tratamiento, monto };
    const dto = { ...delAjuste, causa: causa ?? 'recalculo_de_insumos', renglones: renglones.get(id) ?? [] };
    porDivision.set(ajuste.divisionId, [...(porDivision.get(ajuste.divisionId) ?? []), dto]);
  }
  return porDivision;
}

async function renglonesDe(ajusteIds: string[]): Promise<Map<string, RenglonDeDivisionDto[]>> {
  const porAjuste = new Map<string, RenglonDeDivisionDto[]>();
  if (ajusteIds.length === 0) return porAjuste;
  const filas = await transaccionEnCurso()
    .select({ renglon: renglonesDeAjusteDeDivision, rubroNombre: rubros.nombre })
    .from(renglonesDeAjusteDeDivision)
    .innerJoin(rubros, eq(renglonesDeAjusteDeDivision.rubroId, rubros.id))
    .where(inArray(renglonesDeAjusteDeDivision.ajusteId, ajusteIds))
    .orderBy(asc(rubros.nombre));
  for (const { renglon, rubroNombre } of filas) {
    const dto = { rubroId: renglon.rubroId, rubroNombre, monto: renglon.monto };
    porAjuste.set(renglon.ajusteId, [...(porAjuste.get(renglon.ajusteId) ?? []), dto]);
  }
  return porAjuste;
}
